// قوانين اللعبة بدون أي رسم، عشان تنفحص لحالها (test/logic.test.js).
(function (root) {
  const STATS = ['speed', 'burst', 'breath'];
  const STAT_NAMES = { speed: 'السرعة', burst: 'الانطلاقة', breath: 'النفس' };
  // w = فرصة ظهور اللون بالصدفة. الأندر أغلى، ولا يعطي أفضلية بالسباق.
  const COATS = {
    asfar: { m: 'أصفر', f: 'صفراء', w: 30, base: '#d9a860', dark: '#a87436', light: '#f0cb8c', worth: 0 },
    ahmar: { m: 'أحمر', f: 'حمراء', w: 28, base: '#a8592f', dark: '#743519', light: '#cf8352', worth: 0 },
    ashal: { m: 'أشعل', f: 'شعلاء', w: 20, base: '#c98348', dark: '#8f5427', light: '#e9ad74', worth: 60 },
    ashqah: { m: 'أشقح', f: 'شقحاء', w: 12, base: '#ecd0a6', dark: '#b9946a', light: '#fff0d4', worth: 160 },
    amlah: { m: 'أملح', f: 'ملحاء', w: 7, base: '#3d2c29', dark: '#1d1315', light: '#6b4f47', worth: 320 },
    awdah: { m: 'أوضح', f: 'وضحاء', w: 3, base: '#f6f0e4', dark: '#bfb4a6', light: '#ffffff', worth: 700 }
  };
  const TRAITS = { blaze: 'غرّة بيضاء', socks: 'حجول بيضاء', hump: 'سنام عالي', neck: 'رقبة طويلة' };
  const NAMES = {
    m: ['صوغان', 'شاهين', 'مياس', 'هدّاد', 'سمحان', 'برّاق', 'طيّار', 'عزّام', 'ذيبان', 'نشمي', 'مشهور', 'زعفران'],
    f: ['غزالة', 'ريمة', 'هملولة', 'عنود', 'ظبية', 'مزنة', 'شيهانة', 'خزامى', 'جوهرة', 'نوف', 'ذهيبة', 'عاصفة']
  };
  const TIERS = [
    { id: 0, name: 'شوط العزبة', dist: 400, level: 33, skill: 0.3, prizes: [300, 160, 90, 50, 30] },
    { id: 1, name: 'شوط الديرة', dist: 500, level: 62, skill: 0.72, prizes: [700, 350, 200, 110, 60] },
    { id: 2, name: 'شوط الخليج', dist: 600, level: 84, skill: 0.86, prizes: [1600, 800, 450, 220, 120] }
  ];
  const PREGNANT_MS = 120e3, GROW_MS = 120e3, RACE_SKIP_MS = 40e3, MAX_HERD = 12;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pick = (a, r) => a[Math.floor(r() * a.length)];
  const gauss = r => (r() + r() + r() + r() - 2) * 1.0;

  function randomCoat(r) {
    const all = Object.entries(COATS); let n = r() * all.reduce((s, [, c]) => s + c.w, 0);
    for (const [k, c] of all) if ((n -= c.w) < 0) return k;
    return 'asfar';
  }
  let seq = 0;
  const newId = r => Date.now().toString(36) + (seq++).toString(36) + Math.floor(r() * 1e6).toString(36);

  function makeCamel(o, r) {
    const sex = o.sex || (r() < 0.5 ? 'm' : 'f');
    const genes = {}, now = {}, cap = {};
    for (const k of STATS) {
      genes[k] = Math.round(clamp(o.genes[k], 10, 92));
      now[k] = genes[k];
      cap[k] = Math.round(clamp(genes[k] + 14 + r() * 14, 20, 100));
    }
    return { id: newId(r), name: o.name || pick(NAMES[sex], r), sex, coat: o.coat || randomCoat(r), traits: o.traits || [],
      genes, now, cap, bornAt: o.bornAt || 0, adultAt: o.adultAt || 0, due: 0, calf: null, wins: 0, races: 0 };
  }

  // المولود ياخذ من جينات الأم والأب، مو من التدريب.
  function conceive(mom, dad, r) {
    const genes = {}; let jump = null;
    for (const k of STATS) {
      const mix = 0.3 + r() * 0.4;
      genes[k] = mom.genes[k] * mix + dad.genes[k] * (1 - mix) + 2.5 + gauss(r) * 9;
    }
    if (r() < 0.14) { jump = pick(STATS, r); genes[jump] += 10 + r() * 8; }
    const roll = r();
    const coat = roll < 0.44 ? mom.coat : roll < 0.88 ? dad.coat : randomCoat(r);
    const traits = Object.keys(TRAITS).filter(t => {
      const n = mom.traits.includes(t) + dad.traits.includes(t);
      return r() < [0.05, 0.45, 0.8][n];
    });
    return { genes, coat, traits, jump };
  }
  const isAdult = (c, t) => c.adultAt <= t;
  const canRace = (c, t) => isAdult(c, t) && !c.due;
  const canBreed = (c, t) => isAdult(c, t) && !c.due;

  function breed(s, mom, dad, t, r) {
    if (mom.sex !== 'f' || dad.sex !== 'm' || !canBreed(mom, t) || !isAdult(dad, t)) return false;
    if (s.herd.length + s.herd.filter(c => c.due).length >= MAX_HERD) return false;
    mom.calf = conceive(mom, dad, r); mom.due = t + PREGNANT_MS;
    return true;
  }
  const power = c => Math.round((c.now.speed + c.now.burst + c.now.breath) / 3);
  function breedAll(s, t, r) {
    const dad = s.herd.filter(c => c.sex === 'm' && isAdult(c, t)).sort((a, b) => power(b) - power(a))[0];
    return dad ? s.herd.filter(c => c.sex === 'f').filter(m => breed(s, m, dad, t, r)).length : 0;
  }
  // يولّد كل اللي حان وقتها. يشتغل حتى لو كانت اللعبة مسكرة.
  function births(s, t, r) {
    const born = [];
    for (const mom of s.herd.slice()) {
      if (mom.due > t + PREGNANT_MS) mom.due = t + PREGNANT_MS; // لو رجعت ساعة الجهاز للخلف
      if (mom.adultAt > t + GROW_MS) mom.adultAt = t + GROW_MS;
      if (!mom.due || mom.due > t) continue;
      const k = makeCamel({ ...mom.calf, bornAt: mom.due, adultAt: mom.due + GROW_MS }, r);
      k.jump = mom.calf.jump; mom.due = 0; mom.calf = null;
      s.herd.push(k); born.push(k);
    }
    return born;
  }
  function skipTime(s, ms) { for (const c of s.herd) { if (c.due) c.due -= ms; if (c.adultAt) c.adultAt -= ms; } }

  const trainCost = (c, k) => 30 + c.now[k] * 2;
  function train(s, c, k, t) {
    if (!isAdult(c, t) || c.now[k] >= c.cap[k] || s.coins < trainCost(c, k)) return false;
    s.coins -= trainCost(c, k); c.now[k] = Math.min(c.cap[k], c.now[k] + 3);
    return true;
  }
  const price = c => Math.round((60 + Math.pow(power(c), 1.6) * 0.45 + COATS[c.coat].worth + c.traits.length * 90) / 10) * 10;
  // ما تقدر تبيع آخر فحل أو آخر ناقة، عشان ما توقف لعبتك.
  function sellBlock(s, c, t) {
    if (c.due) return 'لقحة، انتظر لين تولد';
    if (isAdult(c, t) && s.herd.filter(x => x.sex === c.sex && isAdult(x, t)).length < 2)
      return c.sex === 'm' ? 'هذا آخر فحل عندك' : 'هذي آخر ناقة عندك';
    return '';
  }
  function sell(s, c, t) {
    if (sellBlock(s, c, t)) return 0;
    const p = price(c); s.coins += p; s.herd = s.herd.filter(x => x !== c); return p;
  }

  function newGame(r) {
    const f = makeCamel({ sex: 'f', name: 'غزالة', coat: 'asfar', genes: { speed: 38, burst: 32, breath: 42 }, traits: [] }, r);
    const m = makeCamel({ sex: 'm', name: 'صوغان', coat: 'ahmar', genes: { speed: 40, burst: 40, breath: 34 }, traits: ['blaze'] }, r);
    return { v: 1, coins: 200, herd: [m, f], tier: 0, quest: 0, giftDay: '', giftRun: 0, bred: 0, trained: 0, born: 0, races: 0, wins: [0, 0, 0], best: [0, 0, 0], mute: false };
  }
  // يرفض أي حفظ ناقص أو خربان بدل ما يكسر اللعبة.
  function valid(s) {
    const num = Number.isFinite;
    return !!s && s.v === 1 && num(s.coins) && s.coins >= 0 && [0, 1, 2].includes(s.tier) && num(s.quest)
      && ['bred', 'trained', 'born', 'races', 'giftRun'].every(k => num(s[k]))
      && [s.wins, s.best].every(a => Array.isArray(a) && a.length === 3 && a.every(num))
      && Array.isArray(s.herd) && s.herd.length > 1 && s.herd.length <= MAX_HERD
      && s.herd.some(c => c && c.sex === 'm') && s.herd.some(c => c && c.sex === 'f')
      && s.herd.every(c => c && typeof c.id === 'string' && typeof c.name === 'string' && 'mf'.includes(c.sex) && Object.hasOwn(COATS, c.coat)
        && Array.isArray(c.traits) && c.traits.every(t => Object.hasOwn(TRAITS, t)) && num(c.due) && num(c.adultAt) && num(c.wins) && num(c.races)
        && (!c.due || (c.calf && c.calf.genes && STATS.every(k => num(c.calf.genes[k])) && Object.hasOwn(COATS, c.calf.coat) && Array.isArray(c.calf.traits)))
        && [c.genes, c.now, c.cap].every(o => o && STATS.every(k => num(o[k]))));
  }

  // ---- السباق: نفس القوانين للاعب والكمبيوتر ----
  const SWEEP = 1.5, COOL = 0.45;
  // مؤشر الضرب رايح جاي بين ٠ و١، والأخضر بالنص
  const needle = t => { const p = (t / SWEEP) % 2; return p < 1 ? p : 2 - p; };
  function grade(n) { const d = Math.abs(n - 0.5); return d < 0.085 ? 2 : d < 0.2 ? 1 : 0; }
  const racer = (camel, ai) => ({ camel, st: camel.now, ai: ai || null, pos: 0, v: 0, wind: 100, boost: 0, cool: 0, next: 1, time: 0, last: -1 });
  function whip(x, g) {
    if (x.cool > 0 || x.time) return -1;
    x.cool = COOL; x.last = g;
    const tired = x.wind < 12;
    x.wind = Math.max(0, x.wind - [13, 10, 8][g]);
    if (!tired) x.boost = Math.max(x.boost, [0, 0.55, 1][g]);
    return g;
  }
  function step(x, dt, t, dist, r) {
    if (x.time) { x.v += (5 - x.v) * dt; x.pos += x.v * dt; return; }
    x.cool = Math.max(0, x.cool - dt);
    if (x.ai && t >= x.next) {
      const left = dist - x.pos, keep = left < 90 ? 12 : 34;
      if (x.wind > keep) { const q = r(); whip(x, q < x.ai * 0.75 ? 2 : q < x.ai * 0.75 + 0.35 ? 1 : 0); }
      x.next = t + 1.35 + r() * 0.9;
    }
    const top = 9.2 + x.st.speed * 0.018 + x.boost * (1.5 + x.st.burst * 0.013);
    const want = x.wind < 12 ? top * 0.86 : top;
    x.v += (want - x.v) * Math.min(1, dt * 2.6);
    x.boost = Math.max(0, x.boost - dt / 1.7);
    x.wind = Math.min(100, x.wind + (2.2 + x.st.breath * 0.032) * dt);
    const before = x.pos; x.pos += x.v * dt;
    if (x.pos >= dist) x.time = t - dt + dt * (dist - before) / (x.pos - before);
  }
  function rivals(tier, r) {
    const T = TIERS[tier], names = NAMES.m.concat(NAMES.f).sort(() => r() - 0.5), coats = Object.keys(COATS);
    return [0, 1, 2, 3].map(i => {
      const g = {}; for (const k of STATS) g[k] = T.level + (i - 1.5) * 4 + gauss(r) * 7;
      const c = makeCamel({ sex: NAMES.m.includes(names[i]) ? 'm' : 'f', name: names[i], coat: coats[Math.floor(r() * 5)], genes: g, traits: [] }, r);
      return racer(c, clamp(T.skill + (i - 1.5) * 0.06, 0.1, 0.95));
    });
  }
  const order = rs => rs.slice().sort((a, b) => (a.time || Infinity) - (b.time || Infinity) || b.pos - a.pos);

  function settle(s, tier, camel, place, time) {
    const prize = TIERS[tier].prizes[place - 1];
    s.coins += prize; s.races++; camel.races++;
    let unlocked = false;
    if (place === 1) { s.wins[tier]++; camel.wins++; if (tier === s.tier && tier < 2) { s.tier++; unlocked = true; } }
    const record = !s.best[tier] || time < s.best[tier];
    if (record) s.best[tier] = time;
    skipTime(s, RACE_SKIP_MS);
    return { prize, unlocked, record };
  }

  const QUESTS = [
    { text: 'سابق أول شوط', done: s => s.races > 0, pay: 100, go: 'race' },
    { text: 'لقّح ناقتك', done: s => s.bred > 0, pay: 100, go: 'breed' },
    { text: 'درّب واحد من حلالك', done: s => s.trained > 0, pay: 120, go: 'herd' },
    { text: 'استقبل أول حوار', done: s => s.born > 0, pay: 150, go: 'herd' },
    { text: 'فز بشوط العزبة', done: s => s.wins[0] > 0, pay: 200, go: 'race' },
    { text: 'خل حلالك ٥ رؤوس', done: s => s.herd.length >= 5, pay: 300, go: 'breed' },
    { text: 'فز بشوط الديرة', done: s => s.wins[1] > 0, pay: 500, go: 'race' },
    { text: 'جب لون نادر: ملحاء أو وضحاء', done: s => s.herd.some(c => c.coat === 'amlah' || c.coat === 'awdah'), pay: 600, go: 'breed' },
    { text: 'فز بشوط الخليج', done: s => s.wins[2] > 0, pay: 1500, go: 'race' }
  ];
  const dayKey = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  function gift(s, d) {
    if (s.giftDay === dayKey(d)) return 0;
    const y = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
    s.giftRun = s.giftDay === dayKey(y) ? Math.min(7, s.giftRun + 1) : 1;
    s.giftDay = dayKey(d); const n = 50 + s.giftRun * 50; s.coins += n; return n;
  }

  const api = { STATS, STAT_NAMES, COATS, TRAITS, TIERS, QUESTS, PREGNANT_MS, GROW_MS, RACE_SKIP_MS, MAX_HERD, COOL, clamp, makeCamel, conceive, isAdult, canRace, canBreed,
    breed, breedAll, births, skipTime, trainCost, train, price, sellBlock, sell, newGame, valid, power, needle, grade, racer, whip, step, rivals, order, settle, gift, dayKey };
  if (typeof module !== 'undefined') module.exports = api; else root.L = api;
})(this);
