// سيرفر طعوس: يقدّم اللعبة، الحسابات، الغرف، الصدارة والبلاغات
import { api, whoami, Player } from "./player.js";
import { Room } from "./room.js";
import { Board } from "./board.js";
export { Player, Room, Board };

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname.startsWith("/api/")) return api(req, env, u);
    const m = /^\/room\/(\d{6})$/.exec(u.pathname);
    if (!m) return env.ASSETS.fetch(req);
    if (req.headers.get("Upgrade") !== "websocket") return new Response("websocket only", { status: 426 });
    let host = ""; try { host = new URL(req.headers.get("Origin")).host; } catch {}
    if (host !== u.host) return new Response("forbidden", { status: 403 });
    // الغرف أرقامها قصيرة، فنحد المحاولات عشان محد يدوّر غرف الناس
    if (!(await env.LIMIT.limit({ key: "room" + (req.headers.get("CF-Connecting-IP") || "") })).success) return new Response("slow down", { status: 429 });
    const me = await whoami(req, env);
    if (!me) return new Response("no account", { status: 401 });
    if (await env.BOARD.get(env.BOARD.idFromName("all")).banned(me.id)) return new Response("banned", { status: 403 });
    // الاسم يجي من الحساب نفسه، فما يقدر أحد ينتحل اسم داخل الغرفة
    const h = new Headers(req.headers); h.set("x-id", me.id); h.set("x-name", encodeURIComponent(me.name));
    return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(new Request(req, { headers: h }));
  }
};
