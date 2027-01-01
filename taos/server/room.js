// غرفة خاصة للربع. السيرفر يمرر مكان السيارات، ويحسب وقت السباق، وينسى كل شي إذا فضت
import { DurableObject } from "cloudflare:workers";
import { CARS } from "./cars.js";
import { TRACKS } from "./board.js";
const MAX = 8, QUIET = 25000;
const num = (v, m) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= m;
export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.rate = new Map(); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong")); }
  live() { return this.ctx.getWebSockets().filter(w => w.readyState === 1 && w.deserializeAttachment()); }
  tell(m, not) { const t = JSON.stringify(m); for (const w of this.live()) if (w !== not) try { w.send(t); } catch {} }
  card(a) { return [a.n, a.name, a.car, a.col]; }
  async fetch(req) {
    const id = req.headers.get("x-id"), name = decodeURIComponent(req.headers.get("x-name")), [mine, theirs] = Object.values(new WebSocketPair()); let l = this.live();
    for (const w of l) { const a = w.deserializeAttachment(), same = a.id === id; if (same || Date.now() - this.seen(w) > 15000) { this.gone(w); try { w.close(same ? 4000 : 4003); } catch {} } } l = this.live();
    this.ctx.acceptWebSocket(theirs); const end = (c) => { theirs.serializeAttachment(null); theirs.close(c, "no"); return new Response(null, { status: 101, webSocket: mine }); };
    if (l.length >= MAX) return end(4001);
    const used = l.map(w => w.deserializeAttachment().n); let n = 1; while (used.includes(n)) n++;
    const a = { n, id, name, car: "fatk", col: "#eceae4", at: Date.now() }; theirs.serializeAttachment(a);
    const r = await this.ctx.storage.get("race"); theirs.send(JSON.stringify(["hi", n, l.map(w => this.card(w.deserializeAttachment())), r && Date.now() - r.at < 0 ? [r.t, r.at - Date.now(), r.grid] : null])); this.tell(["in", ...this.card(a)], theirs);
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + QUIET);
    return new Response(null, { status: 101, webSocket: mine });
  }
  async webSocketMessage(w, t) {
    const a = w.deserializeAttachment(); if (!a || typeof t !== "string" || t.length > 400) return;
    const now = Date.now(), r = this.rate.get(a.n) || { c: 0, at: now }; if (now - r.at > 5000) { r.c = 0; r.at = now; } this.rate.set(a.n, r); if (++r.c > 110) { this.gone(w); w.close(4002, "too fast"); return; }
    let m; try { m = JSON.parse(t); } catch { return; } if (!Array.isArray(m)) return;
    switch (m[0]) {
      case "s": if (m.length === 16 && m.slice(1).every(v => num(v, 1e5))) this.tell(["s", a.n, ...m.slice(1)], w); break;
      case "i": if (CARS.includes(m[1]) && /^#[0-9a-f]{6}$/.test(m[2])) { a.car = m[1]; a.col = m[2]; w.serializeAttachment(a); this.tell(["in", ...this.card(a)], w); } break;
      case "q": if (Number.isInteger(m[1]) && m[1] >= 0 && m[1] < 6) this.tell(["q", a.n, m[1]], w); break;   // جمل جاهزة فقط، ما فيه دردشة
      case "race": { if (typeof m[1] !== "string" || !Object.hasOwn(TRACKS, m[1])) break; const o = await this.ctx.storage.get("race"); if (o && now < o.at + 5000) break; const grid = this.live().map(x => x.deserializeAttachment().n).sort(); await this.ctx.storage.put("race", { t: m[1], at: now + 7000, grid, fin: [] }); this.tell(["race", m[1], 7000, grid]); break; }
      case "fin": { const o = await this.ctx.storage.get("race"), ms = o && now - o.at; if (!o || o.t !== m[1] || !o.grid.includes(a.n) || o.fin.includes(a.n) || ms < TRACKS[o.t].min) break; o.fin.push(a.n); await this.ctx.storage.put("race", o); this.tell(["fin", a.n, ms, o.fin.length]); break; }
      case "rep": { const x = this.live().map(y => y.deserializeAttachment()).find(y => y.n === m[1]); if (x && x.id !== a.id && [0, 1, 2].includes(m[2])) { await this.env.BOARD.get(this.env.BOARD.idFromName("all")).report(x.id, x.name, a.id, m[2]); w.send('["rep"]'); } break; }
    }
  }
  gone(w) { const a = w.deserializeAttachment(); if (!a) return; w.serializeAttachment(null); this.rate.delete(a.n); this.tell(["out", a.n], w); }
  webSocketClose(w) { this.gone(w); try { w.close(1000); } catch {} }
  webSocketError(w) { this.gone(w); }
  seen(w) { return Math.max(w.deserializeAttachment()?.at || 0, +(this.ctx.getWebSocketAutoResponseTimestamp(w) || 0)); }
  async alarm() { for (const w of this.live()) if (Date.now() - this.seen(w) > QUIET) { this.gone(w); try { w.close(4003, "quiet"); } catch {} } if (this.live().length) await this.ctx.storage.setAlarm(Date.now() + QUIET); else await this.ctx.storage.deleteAll(); }
}
