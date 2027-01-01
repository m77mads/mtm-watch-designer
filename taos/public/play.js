// السباقات، وحلول التغريز
'use strict';
const Play = (() => {
  const T = THREE, V3 = T.Vector3, { clamp, PEAKS, MT, mtPoint } = World, { min, max, abs, PI, sin, cos, hypot, round } = Math, $ = id => document.getElementById(id);
  const TRACKS = {
    sand: { ar: 'سباق الرمل', note: 'لفة كاملة حول طعس البداية', pay: 9000, r: 15, v: 25, path: [[62, 44], [150, 22], [290, 34], [376, 130], [340, 250], [235, 292], [130, 236], [84, 140], [62, 52]] },
    dunes: { ar: 'طعس ورا طعس', note: 'فوق طعس البداية، وبعدها قمة أم الرمل', pay: 18000, r: 15, v: 23, path: [[172, 62], [250, 150], [330, 20], [400, -130], [455, -270], [520, -430]] },
    trail: { ar: 'درب الجبل', note: 'طريق ضيق يلف على جبل الريم لين القمة', pay: 30000, r: 11, v: 15, path: [], every: 9 },
    climb: { ar: 'تحدي الطلعة', note: 'طلعة وحدة لقمة طعس الذيب، الأسرع يفوز', pay: 22000, r: 15, v: 24, path: [[-505, -386], [-592, -453], [-680, -520]] },
  };
  // باقي الخرايط نفس السباقات على تلالها
  const WM = World.M, rid = t => WM.key === 'desert' ? t : WM.key + '.' + t; if (WM.paths) { for (const k in WM.paths) World.keepClear(TRACKS[k].path = WM.paths[k]); const [a, , c, d, , m] = PEAKS; TRACKS.sand.ar = WM.race; TRACKS.dunes.ar = WM.over; TRACKS.sand.note = WM.geo ? 'لفة كاملة قريبة من البداية' : 'لفة كاملة حول ' + a.name; TRACKS.dunes.note = `فوق ${a.name}، وبعدها ${c.name}`; TRACKS.trail.note = `طريق ضيق يلف على ${m.name} لين القمة`; TRACKS.climb.note = `طلعة وحدة إلى ${d.name}، الأسرع يفوز`; }
  if (WM.geo) Object.assign(TRACKS.trail, { ar: 'درب القمة', note: 'أسهل درب إلى ' + PEAKS[5].name, every: 1, r: 14, v: 18 }); else for (let u = -.015; u < MT.N; u += 14 / (2 * PI * max(30, MT.R - (MT.R - MT.T) * u / MT.N))) TRACKS.trail.path.push(mtPoint(u)); if (!WM.geo) TRACKS.trail.path.push(mtPoint(MT.N), [MT.x - 12, MT.z - 4], [MT.x, MT.z]); for (const k in TRACKS) World.keepClear(TRACKS[k].path);
  let rest = false, g, gate, beam, rope, stake, boards, gTag, race = null, tool = null, rockD = 0, rockT = 0, wasStuck = false;
  const v1 = new V3(), v2 = new V3(), v3 = new V3(), UP = new V3(0, 1, 0);
  const time = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

  function init(o) {
    g = o; const red = new T.MeshStandardMaterial({ color: 0xc8202c, roughness: .6, side: T.DoubleSide }), dark = new T.MeshStandardMaterial({ color: 0x3a3a3c, roughness: .6, metalness: .4 });
    gate = new T.Group(); for (const s of [-1, 1]) { const p = new T.Mesh(new T.CylinderGeometry(.06, .06, 4.4, 6), dark); p.position.set(s * 4.6, 2.2, 0); p.castShadow = true; const f = new T.Mesh(new T.PlaneGeometry(.8, 2.6), red); f.position.set(s * 4.6 - s * .46, 3, 0); gate.add(p, f); }
    beam = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 60, 10, 1, true), new T.MeshBasicMaterial({ color: 0xffb13c, transparent: true, opacity: .2, depthWrite: false, side: T.DoubleSide, fog: false })); beam.position.y = 30; gate.add(beam); gate.visible = false;
    rope = new T.Mesh(new T.CylinderGeometry(.028, .028, 1, 5), new T.MeshStandardMaterial({ color: 0xe0b23a, roughness: .9 })); rope.visible = false;
    stake = new T.Mesh(new T.CylinderGeometry(.05, .02, 1.5, 6), dark); stake.visible = false; boards = new T.Group(); for (let i = 0; i < 2; i++) { const b = new T.Mesh(new T.BoxGeometry(.34, .04, 1.9), new T.MeshStandardMaterial({ color: 0xd9692a, roughness: .7 })); b.castShadow = true; boards.add(b); } boards.visible = false;
    g.scene.add(gate, rope, stake, boards); gTag = g.mkTag('النقطة', 'pk'); g.tag(gTag, v1, false);
    $('rX').onclick = () => { stop(); g.say('وقفنا السباق', '', 1400); }; $('rB').onclick = back;
    $('dig').onclick = dig; $('tAir').onclick = () => { g.air(12); g.say('12 psi', 'التاير المرخي يفرش على ' + WM.soil + '. عط بترول خفيف', 3200); }; $('tBrd').onclick = plank; $('tWin').onclick = winch; $('tTow').onclick = tow; $('tOff').onclick = drop;
  }

  // ---- السباق
  const ang = (t, i) => { const p = TRACKS[t].path, a = p[i], b = p[min(i + 1, p.length - 1)]; return a === b ? 0 : Math.atan2(b[0] - a[0], b[1] - a[1]); };
  function put(p, t, k) { const a = TRACKS[t].path[0], y = ang(t, 0), nar = t === 'trail', side = nar ? (k % 2 ? 2 : -2) : (k % 4 - 1.5) * 4.4, bk = nar ? 5 + Math.floor(k / 2) * 7 : 6 + Math.floor(k / 4) * 8; p.place(a[0] - sin(y) * bk + cos(y) * side, a[1] - cos(y) * bk - sin(y) * side, y); p.gear = 1; p.on = true; return [p.p.x, p.p.z, y]; }
  // online = { grid: رقمي بالترتيب, ms: باقي على البداية }
  function begin(t, vs, online) {
    drop(); stop(); const tr = TRACKS[t], k = online ? online.k : vs ? 1 : 0, s = put(g.phys, t, k); g.start(...s, true); if (tr.sky) g.sky(tr.sky);
    race = { t, tr, vs: vs && !online, online: !!online, i: 1, go: online ? online.ms / 1000 : 3.6, el: 0, done: false, out: [], last: 0, bots: new Map() };
    if (race.vs) { let n = 0; for (const b of g.crew()) { if (n === 1) n++; put(b.p, t, n++); b.p.psi = b.p.psiT = 13; b.p.drive = t === 'sand' ? '4H' : '4H'; race.bots.set(b, { i: 1, st: 0, skill: .84 + Math.random() * .16, fin: 0 }); } }
    $('rc').hidden = false; $('res').hidden = true; if (g.phys.psiT > 18 || g.phys.drive === '2H') { g.phys.psi = g.phys.psiT = t === 'trail' ? 18 : 14; g.phys.drive = '4H'; g.ui(); } setGate();
  }
  const cps = r => r.tr.every || 1, lastI = r => r.tr.path.length - 1, nextCp = (r, i) => min(Math.ceil(i / cps(r)) * cps(r), lastI(r));
  function setGate() { const i = nextCp(race, race.i), p = race.tr.path[i], a = race.tr.path[i - 1]; race.cp = i; gate.position.set(p[0], World.height(p[0], p[1]), p[1]); gate.rotation.y = Math.atan2(p[0] - a[0], p[1] - a[1]); gate.visible = true; }
  function stop() { if (!race) return; if (race.tr.sky) g.sky(g.S.time); race = null; gate.visible = false; $('rc').hidden = true; g.tag(gTag, v1, false); for (const b of g.crew()) b.t = 0; }
  function back() { if (!race || race.done || race.go > 0) return; drop(); const i = race.last, p = race.tr.path[i]; g.phys.place(p[0], p[1], ang(race.t, i)); g.phys.gear = 1; g.cut(); }
  const prog = (r, i, p) => i * 1000 - hypot(r.tr.path[i][0] - p.x, r.tr.path[i][1] - p.z);
  function place() { let n = 1; const me = race.done ? 1e9 : prog(race, race.cp, g.phys.p); if (race.vs) for (const [b, s] of race.bots) if (s.fin || prog(race, nextCp(race, s.i), b.p.p) > me) n++; if (race.online) for (const q of Net.players()) if (race.out.some(o => o.n === q.n)) n++; return n; }
  function finish() {
    const r = race; r.done = true; const el = r.el, n = place(), tr = r.tr, S = g.S, was = S.rt[rid(r.t)], rec = !was || el < was; r.mine = el; gate.visible = false; if (rec && r.t !== 'daily') S.rt[rid(r.t)] = round(el * 100) / 100;
    if (r.t === 'daily') { r.day = Life.done(el); g.pay(r.day.prize); r.prize = r.day.prize; r.place = 1; r.top = null; results(); return; } const win = r.vs && n === 1, prize = round(tr.pay * (r.vs || r.online ? [1, .6, .4, .25][min(n, 4) - 1] : rec ? .5 : .2) / 100) * 100; g.pay(prize); r.prize = prize; r.place = n; if (!r.online) r.out.push({ me: 1, name: 'أنت', s: el }); else Net.fin(r.t); r.out.sort((a, b) => a.s - b.s); r.top = null; results();
    Net.score(rid(r.t), round(el * 1000), win).then(l => { if (race === r) { r.top = l; results(); } });
  }
  function results() {
    const r = race; if (!r || !r.done) return; const e = $('res'); if (e.hidden) $('msg').classList.remove('v'); e.hidden = false; $('rc').hidden = true; const row = (a, b, me) => { const d = document.createElement('div'); d.className = 'rw' + (me ? ' me' : ''); const x = document.createElement('span'), y = document.createElement('span'); x.textContent = a; y.textContent = b; y.className = 'n'; d.append(x, y); return d; };
    $('resT').textContent = r.online || r.vs ? ['الأول', 'الثاني', 'الثالث', 'الرابع'][r.place - 1] || 'المركز ' + r.place : 'وصلت'; $('resP').textContent = `${time(r.mine)}  ·  +${g.fmt(r.prize)} نقطة`;
    if (r.day) { $('resT').textContent = `${r.tr.ar}  ${Life.star(r.day.st)}`; $('resP').textContent = `${time(r.mine)}  ·  ${r.day.prize ? `+${g.fmt(r.day.prize)} نقطة` : 'ما كسرت رقمك'}${r.day.n > 1 ? `  ·  ${r.day.n} أيام ورا بعض` : ''}`; $('resL').replaceChildren(...[3, 2, 1].map(k => row(Life.star(k), 'أقل من ' + time(r.tr.T3[3 - k]), r.day.st === k))); $('resS').textContent = 'أرسله لربعك'; $('resS').hidden = false; return; } $('resS').hidden = true; const l = r.out.map((o, i) => row(`${i + 1}. ${o.name}`, time(o.s), o.me)); if (r.vs) for (const [b, s] of r.bots) if (!s.fin) l.push(row(b.n, 'بالطريق')); if (r.top && r.top.length) { const h = document.createElement('b'); h.textContent = 'أسرع اللاعبين'; l.push(h, ...r.top.slice(0, 5).map((o, i) => row(`${i + 1}. ${o.name}`, time(o.ms / 1000)))); } $('resL').replaceChildren(...l);
  }
  // نتيجة صاحبك من السيرفر
  function friendFin(n, name, ms, me) { if (!race || !race.online || race.out.some(o => o.n === n)) return; race.out.push({ n, name: me ? 'أنت' : name, s: ms / 1000, me }); race.out.sort((a, b) => a.s - b.s); if (me) { race.place = race.out.findIndex(o => o.me) + 1; } results(); if (!me && !race.done) g.say(`${name} وصل`, time(ms / 1000), 1800); }
  function botDrive(b, dt) {
    const s = race && race.bots.get(b); if (!s) return false; const p = b.p, path = race.tr.path, f = v1.set(0, 0, 1).applyQuaternion(p.q); b.i.hand = 0; if (race.go > 0 || s.fin) { b.i.gas = 0; b.i.brake = 1; b.i.steer = 0; return true; }
    let d = hypot(path[s.i][0] - p.p.x, path[s.i][1] - p.p.z); if (d < race.tr.r * (race.t === 'trail' ? .9 : 1)) { if (s.i === path.length - 1) { s.fin = race.el; race.out.push({ name: b.n, s: race.el }); race.out.sort((a, c) => a.s - c.s); results(); return true; } s.i++; s.far = 0; }
    const q = path[s.i]; let e = Math.atan2(q[0] - p.p.x, q[1] - p.p.z) - Math.atan2(f.x, f.z); e = Math.atan2(sin(e), cos(e)); const want = clamp(race.tr.v * s.skill * (1 - abs(e) * .75), 5, 30);
    b.i.steer = clamp(e * 1.8, -1, 1); b.i.gas = clamp((want - p.vf) * .35, 0, 1); b.i.brake = clamp((p.vf - want - 2) * .2, 0, .8);
    s.st = p.v.length() < 1.2 || p.up < .3 ? s.st + dt : 0; if (s.st > 1.6) p.sink = 0; if (s.st > 3.4) { s.st = 0; const k = s.i - 1; p.place(path[k][0], path[k][1], ang(race.t, k)); p.gear = 1; } return true;
  }
  let said = 9;
  function raceTick(dt) {
    const r = race, P = g.phys; if (r.go > 0) { r.go -= dt; const n = Math.ceil(r.go); if (n !== said && n <= 3) { said = n; if (n > 0) { g.say(String(n), r.tr.ar, 900); Snd.click(); } else { g.say('يلا', '', 900); Snd.horn(); } } else if (n > 3) { if (said !== n) { said = n; g.say(r.tr.ar, r.tr.note, 1500); } } }
    else r.el += dt;
    if (!r.done) {
      const q = r.tr.path[r.cp], d = hypot(q[0] - P.p.x, q[1] - P.p.z); if (r.go <= 0 && d < r.tr.r) { r.last = r.cp; if (r.cp === lastI(r)) { finish(); return; } r.i = r.cp + 1; Snd.click(); setGate(); }
      const f = g.fwd, a = Math.atan2(q[0] - P.p.x, q[1] - P.p.z) - Math.atan2(f.x, f.z); $('rA').style.transform = `rotate(${(-a).toFixed(2)}rad)`; const n = Math.ceil(lastI(r) / cps(r)); $('rT').textContent = time(r.el); $('rI').textContent = `${Math.ceil(r.cp / cps(r)) - 1}/${n}` + (r.vs ? `  ·  المركز ${place()}` : '') + (r.tr.T3 ? `  ·  ${r.el <= r.tr.T3[2] ? Life.star(r.tr.T3.filter(v => r.el <= v).length) : ''}` : '');
      beam.material.opacity = clamp(d / 260, .04, .2); v1.copy(gate.position); v1.y += 6; g.tag(gTag, v1, true);
    } else g.tag(gTag, v1, false);
  }

  // ---- التغريز: كل حل له طريقته
  function dust(n) { for (const w of g.phys.wh) for (let i = 0; i < n; i++) World.puff(w.cx, World.height(w.cx, w.cz) + .15, w.cz, (Math.random() - .5) * 4, 1.5 + Math.random() * 2, (Math.random() - .5) * 4, .4, .8, .6); }
  function dig() { const P = g.phys; P.sink = max(0, P.sink - .22); Snd.dig(); dust(5); if (P.sink < .12) g.say('طلعت', P.psiT > 20 ? 'نزّل هوا التواير عشان ما تغرّز مرة ثانية' : 'خفيف على البترول'); }
  function plank() { drop(); const P = g.phys; P.plank = 9; Snd.dig(); dust(2); boards.visible = true; const y = Math.atan2(g.fwd.x, g.fwd.z); boards.children.forEach((b, i) => { const w = P.wh[i + 2], x = w.cx + g.fwd.x * .9, z = w.cz + g.fwd.z * .9; b.position.set(x, World.height(x, z) + .03, z); b.quaternion.setFromUnitVectors(UP, World.normal(x, z, v2)).multiply(new T.Quaternion().setFromAxisAngle(UP, y)); }); g.say('الصاجات تحت التواير', 'عط بترول خفيف واطلع عليها', 3000); }
  const hook = (p, z, o) => o.set(0, -.15, z).applyQuaternion(p.q).add(p.p);
  function line(a, b) { const l = a.distanceTo(b); rope.visible = true; rope.position.copy(a).add(b).multiplyScalar(.5); rope.scale.set(1, l, 1); rope.quaternion.setFromUnitVectors(UP, v3.copy(b).sub(a).multiplyScalar(1 / l)); }
  function winch() {
    drop(); rest = false; const P = g.phys, a = World.anchor(P.p.x, P.p.z, g.fwd.x, g.fwd.z), h = new V3(); if (a) h.set(a[0], a[1] + .7, a[2]); else { const x = P.p.x + g.fwd.x * 24, z = P.p.z + g.fwd.z * 24; h.set(x, World.height(x, z) + .5, z); stake.position.copy(h); stake.rotation.set(-g.fwd.z * .4, 0, g.fwd.x * .4); stake.visible = true; }
    P.pull = { f: new V3(), z: 2.3 }; tool = { k: 'winch', h, t: 16, x0: P.p.clone() }; $('tOff').hidden = false; g.say('الونش يسحب', a ? (a[3] ? 'ربطناه بالصخرة' : 'ربطناه بالشجرة') : 'ما فيه شجرة قريبة، دقينا وتد بالأرض', 3000);
  }
  function tow() {
    drop(); const P = g.phys, f = Net.near(P.p, 30); if (f) { P.pull = { f: new V3(), z: 2.3 }; tool = { k: 'friend', f, t: 60, x0: P.p.clone() }; $('tOff').hidden = false; g.say(`ربطنا السلب بسيارة ${f.name}`, 'قول له يمشي قدام شوي شوي', 3500); Net.phrase(1); return; }
    const c = g.crew(); if (!c.length) { g.say('محد قريب منك', 'قول لربعك يجونك، أو جرّب الونش'); return; } const b = c.reduce((a, x) => x.p.p.distanceToSquared(P.p) < a.p.p.distanceToSquared(P.p) ? x : a);
    const y = Math.atan2(g.fwd.x, g.fwd.z); g.go(() => { if (!P) return; b.p.place(P.p.x + g.fwd.x * 9.5, P.p.z + g.fwd.z * 9.5, y); b.p.gear = 1; b.p.drive = '4L'; b.p.sink = 0; P.pull = { f: new V3(), z: 2.3 }; tool = { k: 'tow', b, t: 16, w: 1.2, x0: P.p.clone(), y }; $('tOff').hidden = false; g.say(`${b.n} ربط السلب`, 'عط بترول خفيف معه', 3000); });
  }
  function drop() { if (!tool) return; if (tool.b) { tool.b.p.pull = null; tool.b.p.drive = '4H'; tool.b.t = 0; } tool = null; g.phys.pull = null; rope.visible = stake.visible = false; $('tOff').hidden = true; }
  function toolTick(dt) {
    const P = g.phys; if (boards.visible && P.plank <= 0) boards.visible = false; if (!tool) return; const o = tool, a = hook(P, 2.3, new V3()); let b = o.h; if (o.b) { b = hook(o.b.p, -2.4, new V3()); } else if (o.f) b = hook(o.f.s, -2.4, new V3());
    const d = a.distanceTo(b), dir = v2.copy(b).sub(a).multiplyScalar(1 / (d || 1)), v = P.v.dot(dir), moved = P.p.distanceTo(o.x0); let F = 0; o.t -= dt;
    if (o.k === 'winch') F = clamp((1.5 - v) * 30000, 0, 27000); else { const rv = (o.b ? o.b.p.v : o.f.v).dot(dir) - v; F = clamp((d - 4.9) * 9000 + rv * 4000, 0, 26000); }
    P.pull.f.copy(dir).multiplyScalar(F); if (o.b) { o.w -= dt; o.b.p.sink = 0; o.b.p.pull = { f: P.pull.f.clone().multiplyScalar(-.45), z: -2.4 }; } line(a, b);
    if (o.t <= 0 || d > 42 || (o.k === 'winch' ? d < 5 || (moved > 7 && P.sink < .05) : moved > 11 && P.sink < .05)) { const ok = P.sink < .2; rest = o.k === 'winch'; drop(); if (ok) g.say('طلعت', o.b ? `كفو ${o.b.n}` : 'خفيف على البترول'); }
  }
  // هز السيارة: قدام وورا بسرعة يفك السيارة
  function rock(dt) { const P = g.phys, i = g.inp, d = i.gas > .35 && abs(P.gear) ? Math.sign(P.gear) : 0; rockT += dt; if (d && d !== rockD) { if (rockD && rockT < 2.4 && P.sink > .1 && P.v.length() < 3) { P.sink = max(0, P.sink - .1); dust(1); } rockD = d; rockT = 0; } }
  function tick(dt) { const P = g.phys; if (race) raceTick(dt); toolTick(dt); rock(dt); const s = P.sink > .55 && P.v.length() < 1.2 && !tool, show = s || (wasStuck && P.sink > .15 && P.v.length() < 2 && !tool && P.plank <= 0); if (show !== wasStuck) { wasStuck = show; $('rec').hidden = $('dig').hidden = !show; g.stage.classList.toggle('stuck', show); if (s) { $('air').hidden = true; g.say('غرّزت', 'اختر حل، أو هزها: قدام وورا ورا بعض', 4200); } } }
  function botTool(b, dt) { if (!tool || tool.b !== b) return false; const p = b.p, f = v1.set(0, 0, 1).applyQuaternion(p.q); let e = tool.y - Math.atan2(f.x, f.z); e = Math.atan2(sin(e), cos(e)); b.i.steer = clamp(e * 1.5, -1, 1); b.i.hand = 0; b.i.brake = tool.w > 0 ? 1 : 0; b.i.gas = tool.w > 0 ? 0 : clamp((3.4 - p.vf) * .7, 0, 1); return true; }
  // نعدلها شوي شوي بدل ما تنط فجأة
  let up = null; function right() { const P = g.phys; if (up) return; drop(); const n = World.normal(P.p.x, P.p.z, new V3()), y = Math.atan2(g.fwd.x, g.fwd.z); up = { t: 0, a: P.q.clone(), b: new T.Quaternion().setFromUnitVectors(UP, n).multiply(new T.Quaternion().setFromAxisAngle(UP, y)), x: P.p.x, z: P.p.z, y: P.p.y }; Snd.hiss(); }
  function righting(dt) { if (!up) return false; const P = g.phys; up.t = min(1, up.t + dt / 1.5); const k = up.t * up.t * (3 - 2 * up.t); P.q.slerpQuaternions(up.a, up.b, k); P.p.set(up.x, max(up.y + (World.height(up.x, up.z) + .95 - up.y) * k, World.height(up.x, up.z) + .7) + sin(k * PI) * .5, up.z); P.v.set(0, 0, 0); P.w.set(0, 0, 0); if (up.t >= 1) { up = null; P.gear = 1; P.sink = 0; } return true; }
  const html = () => `<div class="in"><div><h2>السباقات</h2>${Life.html()}${Object.entries(TRACKS).filter(e => e[0] !== 'daily').map(([k, t]) => `<button class="it" data-race="${k}"><span>${t.ar}<small>${t.note}${g.S.rt[rid(k)] ? ` · أفضل وقت ${time(g.S.rt[rid(k)])}` : ''}</small></span><span class="n">${g.fmt(t.pay)}</span></button>`).join('')}</div><div><h2>${Net.on ? 'سباق مع ربعك' : 'ضد مين؟'}</h2>${Net.on ? '<p>اضغط السباق ويبدأ عند كل اللي بالغرفة بنفس الوقت.</p>' : `<div class="seg" data-n="vs">${[['1', 'الشلة'], ['0', 'ضد الوقت']].map(([k, t]) => `<button data-k="${k}" class="${(g.S.vs !== 0) === (k === '1') ? 'on' : ''}">${t}</button>`).join('')}</div><p>الأول ياخذ الجايزة كاملة. وإذا تبي تسابق ربعك، افتح غرفة من «الربع».</p>`}</div></div>`;
  function click(d) { if (d.life) return Life.click(d); if (d.race) { if (Net.on) { Net.race(d.race); g.menu(false); } else g.go(() => begin(d.race, g.S.vs !== 0)); return true; } return false; }
  return { init, tick, begin, stop, drop, right, righting, html, click, friendFin, TRACKS, time, bot: (b, dt) => botTool(b, dt) || botDrive(b, dt), get race() { return race; }, get hold() { return !!race && (race.go > 0 || (race.done && !$('res').hidden)); }, resting(gas) { if (gas > .1) rest = false; return rest; }, get tool() { return tool; }, close() { $('res').hidden = true; stop(); } };
})();
