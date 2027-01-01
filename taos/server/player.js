// مخزن خاص لكل حساب. الحساب ينفتح برمز سري، وما نخزّن الرمز نفسه، بس بصمته
import { DurableObject } from "cloudflare:workers";
import { okName } from "./names.js";
import { CARS } from "./cars.js";
import { TRACKS } from "./board.js";
const YEAR = 365 * 864e5, ABC = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const UPS = ["filter", "exhaust", "cams", "crank", "swap", "turbo", "tyres", "susp"];
const int = (v, m) => Number.isFinite(+v) ? Math.min(m, Math.max(0, Math.floor(+v))) : 0;
const obj = v => v && typeof v === "object" && !Array.isArray(v) ? v : {};
// ما ينحفظ إلا اللي نعرفه، مهما أرسل المتصفح
export function cleanSave(s) {
  s = obj(s); const o = { money: int(s.money, 5e7), car: CARS.includes(s.car) ? s.car : "fatk", own: { fatk: 1 }, up: {}, col: {}, done: {}, best: {}, rt: {} };
  for (const c of CARS) { if (obj(s.own)[c]) o.own[c] = 1; const u = obj(obj(s.up)[c]); for (const k of UPS) if (u[k]) (o.up[c] ||= {})[k] = 1; const q = obj(s.col)[c]; if (/^#[0-9a-f]{6}$/.test(q)) o.col[c] = q; }
  if (!o.own[o.car]) o.car = "fatk";
  for (let i = 0; i < 64; i++) { if (obj(s.done)[i]) o.done[i] = 1; const b = +obj(s.best)[i]; if (b > 0 && b < 3600) o.best[i] = Math.round(b * 100) / 100; }
  for (const t in TRACKS) { const v = +obj(s.rt)[t]; if (v * 1000 >= TRACKS[t].min && v < 3600) o.rt[t] = Math.round(v * 100) / 100; }
  return o;
}
export class Player extends DurableObject {
  async me() { return await this.ctx.storage.get("me") || null; }
  async make(name) { if (await this.me()) return null; const m = { name, made: Date.now(), save: null, saved: 0, races: 0, wins: 0 }; await this.put(m); return m; }
  async put(m) { await this.ctx.storage.put("me", m); await this.ctx.storage.setAlarm(Date.now() + YEAR); return m; }
  async change(o) { const m = await this.me(); return m && this.put({ ...m, ...o }); }
  async raced(win) { const m = await this.me(); return m && this.put({ ...m, races: m.races + 1, wins: m.wins + (win ? 1 : 0) }); }
  async erase() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  async alarm() { await this.ctx.storage.deleteAll(); }   // سنة بدون لعب: ينحذف
}
const hash = async c => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("taos:" + c)))].map(x => x.toString(16).padStart(2, "0")).join("");
const codeOf = req => /(?:^|;\s*)taos=([0-9A-Z]{20})(?:;|$)/.exec(req.headers.get("Cookie") || "")?.[1];
export async function whoami(req, env) { const c = codeOf(req); if (!c) return null; const id = await hash(c), m = await env.PLAYER.get(env.PLAYER.idFromName(id)).me(); return m && { id, ...m }; }
const cookie = (c, age = 34560000) => `taos=${c}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const show = m => ({ name: m.name, made: m.made, save: m.save, saved: m.saved, races: m.races, wins: m.wins });
async function same(a, b) { if (typeof a !== "string" || typeof b !== "string" || b.length < 16) return false; const [x, y] = await Promise.all([a, b].map(hash)); let d = 0; for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i); return d === 0; }

export async function api(req, env, u) {
  const J = (o, status = 200, set) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", ...(set && { "set-cookie": set }) } });
  const post = req.method === "POST", path = u.pathname.slice(5), ip = req.headers.get("CF-Connecting-IP") || ""; if (!post && req.method !== "GET") return J({}, 405);
  let host = ""; try { host = new URL(req.headers.get("Origin")).host; } catch {} if (post && host !== u.host) return J({}, 403);
  let b = {}; if (post) { const t = await req.text(); if (t.length > 4000) return J({}, 413); try { b = obj(JSON.parse(t)); } catch { return J({}, 400); } }
  const slow = async (k, l = env.LIMIT) => !(await l.limit({ key: k + ip })).success, board = env.BOARD.get(env.BOARD.idFromName("all")), stub = id => env.PLAYER.get(env.PLAYER.idFromName(id));
  if (!post && path === "board") { const t = u.searchParams.get("t"); return TRACKS[t] ? J(await board.top(t)) : J({}, 400); }
  if (post && path === "new") {
    if (await slow("new")) return J({}, 429); if (b.ok !== true) return J({ why: "terms" }, 400); const n = okName(b.name); if (!n) return J({ why: "name" }, 400);
    const c = [...crypto.getRandomValues(new Uint8Array(20))].map(x => ABC[x & 31]).join(""); return J(show(await stub(await hash(c)).make(n)), 200, cookie(c));
  }
  if (post && path === "login") { if (await slow("login")) return J({}, 429); const c = String(b.code ?? "").toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/[^0-9A-Z]/g, ""); const m = c.length === 20 && await stub(await hash(c)).me(); return m ? J(show(m), 200, cookie(c)) : J({}, 404); }
  if (post && path === "logout") return J({}, 200, cookie("", 0));
  if (post && path === "owner") { if (await slow("owner")) return J({}, 429); if (!(await same(b.key, env.OWNER_KEY))) return J({}, 403); if (/^[0-9a-f]{64}$/.test(b.ban)) await board.ban(b.ban, b.off !== true); return J(await board.owner()); }
  const me = await whoami(req, env); if (!me && !post && path === "me") return J({ srv: 1 }, 200, codeOf(req) ? cookie("", 0) : undefined); if (!me) return J({}, 401, codeOf(req) ? cookie("", 0) : undefined); const P = stub(me.id);
  if (!post && path === "me") return J({ srv: 1, ...show(me) });
  if (!post) return J({}, 404);
  if (path === "name") { if (await slow("name")) return J({}, 429); const n = okName(b.name); if (!n) return J({ why: "name" }, 400); await board.rename(me.id, n); return J(show(await P.change({ name: n }))); }
  if (path === "code") return J({ code: codeOf(req).match(/.{4}/g).join("-") });
  if (path === "save") { if (await slow("save", env.SAVES)) return J({}, 429); const m = await P.change({ save: cleanSave(b.save), saved: Date.now() }); return J({ saved: m.saved }); }
  if (path === "score") { if (await slow("score")) return J({}, 429); const t = TRACKS[b.t], ms = int(b.ms, 36e5); if (!t || ms < t.min) return J({}, 400); await P.raced(b.win === true); await board.score(b.t, me.id, me.name, ms); return J(await board.top(b.t)); }
  if (path === "delete") { await P.erase(); await board.forget(me.id); return J({}, 200, cookie("", 0)); }
  return J({}, 404);
}
