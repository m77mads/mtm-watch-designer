// node --test shoot/test/
const test = require('node:test'), assert = require('node:assert'), L = require('../logic.js');
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// لاعب يضرب كل ما وصل المؤشر للأخضر وعنده نفس. aim = مدى دقته
function play(st, tier, r, aim) {
  const me = L.racer({ now: st }), all = [me, ...L.rivals(tier, r)], D = L.TIERS[tier].dist;
  let t = 0, prev = 0; const dt = 1 / 60;
  while (all.some(x => !x.time) && t < 200) {
    t += dt; const n = L.needle(t);
    if (aim && (prev - 0.5) * (n - 0.5) <= 0 && me.wind > (D - me.pos < 90 ? 12 : 34)) L.whip(me, L.grade(L.clamp(0.5 + (r() - 0.5) * 2 * (1 - aim), 0, 1)));
    prev = n; for (const x of all) L.step(x, dt, t, D, r);
  }
  return { place: L.order(all).indexOf(me) + 1, time: me.time };
}
const flat = n => ({ speed: n, burst: n, breath: n });
const rate = (n, tier, aim) => { let w = 0, T = 0; for (let i = 0; i < 200; i++) { const x = play(flat(n), tier, rng(i * 7 + 1), aim); w += x.place === 1; T += x.time; } return { win: w / 200, time: T / 200 }; };

test('السباق: المهارة تفرق، والعزبة ينفاز فيها من البداية', () => {
  const t = {}; for (const [k, a] of Object.entries({ first: [38, 0, 0.75], idle: [38, 0, 0], pro: [38, 0, 0.95], early: [38, 2, 0.95], late: [88, 2, 0.9], mid: [60, 1, 0.85], midUnder: [45, 1, 0.95] })) t[k] = rate(...a);
  console.log(t);
  assert(t.first.win > 0.3 && t.first.win < 0.85); assert(t.idle.win < 0.02); assert(t.pro.win > t.first.win);
  assert(t.early.win < 0.1); assert(t.late.win > 0.4); assert(t.mid.win > 0.15 && t.mid.win < 0.85); assert(t.midUnder.win < t.mid.win + 0.5);
  for (const x of Object.values(t)) assert(x.time > 30 && x.time < 75);
});
test('التلقيح والولادة والحد الأعلى', () => {
  const r = rng(3), s = L.newGame(r), [m, f] = s.herd;
  assert(!L.breed(s, m, f, 1000, r)); assert(L.breed(s, f, m, 1000, r)); assert(!L.breed(s, f, m, 1000, r)); assert(!L.canRace(f, 1000));
  assert.equal(L.births(s, 1000 + L.PREGNANT_MS - 1, r).length, 0);
  const t = 1000 + L.PREGNANT_MS, [k] = L.births(s, t, r);
  assert(k && s.herd.length === 3 && !L.isAdult(k, t) && L.isAdult(k, t + L.GROW_MS)); assert(L.valid(JSON.parse(JSON.stringify(s))));
  let now = t; for (let i = 0; i < 40; i++) { now += 3e5; L.births(s, now, r); L.breedAll(s, now, r); assert(s.herd.length <= L.MAX_HERD); }
  assert.equal(s.herd.length, L.MAX_HERD);
});
test('الأجيال تتحسن والتدريب ما يتوارث', () => {
  const r = rng(9), s = L.newGame(r), [m, f] = s.herd; let sum = 0;
  for (let i = 0; i < 2000; i++) sum += L.conceive(f, m, r).genes.speed; assert(sum / 2000 > 39 && sum / 2000 < 46);
  s.coins = 1e6; const g = m.genes.speed; while (L.train(s, m, 'speed', 1)); assert.equal(m.genes.speed, g); assert.equal(m.now.speed, m.cap.speed);
});
test('البيع ما يوقف اللعبة', () => {
  const r = rng(5), s = L.newGame(r); for (const c of s.herd.slice()) assert.equal(L.sell(s, c, 1), 0); assert.equal(s.herd.length, 2);
});
test('الحفظ الخربان مرفوض', () => {
  const s = L.newGame(rng(1)); assert(L.valid(s));
  for (const bad of [null, {}, { ...s, coins: null }, { ...s, herd: [] }, { ...s, tier: 9 }, { ...s, wins: [1] }, { ...s, herd: [s.herd[0], { ...s.herd[1], coat: 'constructor' }] }]) assert(!L.valid(bad));
});
test('ساعة الجهاز لو رجعت ما تعلّق الولادة', () => {
  const r = rng(2), s = L.newGame(r), [m, f] = s.herd; L.breed(s, f, m, 1e12, r); L.births(s, 1e9, r); assert(f.due <= 1e9 + L.PREGNANT_MS);
});
test('هدية مرة باليوم وتزيد مع التتابع', () => {
  const s = L.newGame(rng(1)); assert.equal(L.gift(s, new Date(2027, 0, 1)), 100); assert.equal(L.gift(s, new Date(2027, 0, 1)), 0);
  assert.equal(L.gift(s, new Date(2027, 0, 2)), 150); assert.equal(L.gift(s, new Date(2027, 0, 9)), 100);
});
