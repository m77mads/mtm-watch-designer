// أفضل الأوقات، والبلاغات، والموقوفين
import { DurableObject } from "cloudflare:workers";
// أقل وقت معقول لكل مسار بالملي ثانية؛ أي شي أسرع منه غش
export const TRACKS = { sand: { min: 30000 }, dunes: { min: 25000 }, trail: { min: 60000 }, climb: { min: 8000 } };
for (const m of ["snow", "forest", "swamp", "safari", "salmi", "nafud", "liwa"]) for (const t of ["sand", "dunes", "trail", "climb"]) TRACKS[m + "." + t] = TRACKS[t];   // نفس السباقات في باقي الخرايط
for (const m of ["salmi", "nafud", "liwa"]) TRACKS[m + ".trail"] = { min: 22000 };   // درب القمة أقصر من درب الجبل
Object.setPrototypeOf(TRACKS, null);   // عشان أسماء مثل constructor ما تنحسب مسار
const KEEP = 90 * 864e5;
export class Board extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.q = (s, ...a) => ctx.storage.sql.exec(s, ...a);
    this.q("CREATE TABLE IF NOT EXISTS best(t TEXT,id TEXT,name TEXT,ms INT,at INT,PRIMARY KEY(t,id))");
    this.q("CREATE TABLE IF NOT EXISTS reports(who TEXT,name TEXT,by TEXT,why INT,at INT,PRIMARY KEY(who,by))"); this.q("CREATE TABLE IF NOT EXISTS bans(id TEXT PRIMARY KEY,at INT)");
  }
  async top(t) { return this.q("SELECT name,ms FROM best WHERE t=? ORDER BY ms,at LIMIT 20", t).toArray(); }
  async score(t, id, name, ms) { if (!(await this.banned(id))) this.q("INSERT INTO best VALUES(?,?,?,?,?) ON CONFLICT(t,id) DO UPDATE SET at=CASE WHEN excluded.ms<ms THEN excluded.at ELSE at END,ms=min(ms,excluded.ms),name=excluded.name", t, id, name, ms, Date.now()); }
  async rename(id, n) { this.q("UPDATE best SET name=? WHERE id=?", n, id); }
  async report(who, name, by, why) { this.q("DELETE FROM reports WHERE at<?", Date.now() - KEEP); this.q("INSERT OR REPLACE INTO reports VALUES(?,?,?,?,?)", who, name, by, why, Date.now()); if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 864e5); }
  async alarm() { this.q("DELETE FROM reports WHERE at<?", Date.now() - KEEP); if (this.q("SELECT 1 FROM reports LIMIT 1").toArray().length) await this.ctx.storage.setAlarm(Date.now() + 864e5); }
  async banned(id) { return this.q("SELECT 1 FROM bans WHERE id=?", id).toArray().length > 0; }
  async ban(id, on) { if (on) { this.q("INSERT OR IGNORE INTO bans VALUES(?,?)", id, Date.now()); this.q("DELETE FROM best WHERE id=?", id); } else this.q("DELETE FROM bans WHERE id=?", id); }
  async forget(id) { this.q("DELETE FROM best WHERE id=?", id); this.q("DELETE FROM reports WHERE who=? OR by=?", id, id); this.q("DELETE FROM bans WHERE id=?", id); }
  async owner() { return { reports: this.q("SELECT who,name,why,at FROM reports ORDER BY at DESC LIMIT 200").toArray(), bans: this.q("SELECT id,at FROM bans ORDER BY at DESC LIMIT 200").toArray() }; }
}
