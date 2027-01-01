// اللعبة: التحكم، الكاميرات، الشلة، الفلوس، الواجهة
'use strict';
(() => {
  const $ = id => document.getElementById(id), T = THREE, V3 = T.Vector3, { clamp, lerp, PEAKS, SHOP } = World, { min, max, abs, PI, sin, cos, hypot, round } = Math;
  const stage = $('stage'), touch = matchMedia('(pointer:coarse)').matches;
  const fmt = n => Math.round(n).toLocaleString('en-US');

  // ---- الحفظ
  const KEY = 'taos-v1', S = Object.assign({ money: 25000, car: 'fatk', own: { fatk: 1 }, up: {}, col: {}, done: {}, best: {}, auto: true, time: 'day', hi: true }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } };
  const UP = { filter: ['فلتر', 14, 4000], exhaust: ['شكمان', 22, 9000], cams: ['كامات', 38, 18000], crank: ['كرنك', 46, 32000], swap: ['مكينة مجهزة', 90, 48000], turbo: ['تيربو', 150, 65000] };
  const ups = k => S.up[k || S.car] || (S.up[k || S.car] = {});
  const hpOf = k => Car3D.SPECS[k].hp + Object.keys(UP).reduce((a, u) => a + (ups(k)[u] ? UP[u][1] : 0), 0);
  const tuneOf = k => ({ hp: hpOf(k), grip: ups(k).tyres ? 1.12 : 1, spring: ups(k).susp ? 1.25 : 1, turbo: !!ups(k).turbo });
  const COLORS = { '#eceae4': 'أبيض', '#d9cfb8': 'بيج', '#b7babd': 'فضي', '#16181b': 'أسود', '#6d1420': 'عنابي', '#2f4a35': 'زيتي', '#1d3f78': 'كحلي' };

  // ---- المشهد
  let R; try { R = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); } catch { $('lt').textContent = 'متصفحك ما يدعم WebGL، جرّب متصفح ثاني'; return; }
  R.toneMapping = T.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 2, .5, 2600), rear = new T.PerspectiveCamera(24, 3.2, .5, 500); let pr = min(devicePixelRatio || 1, 2), SW = 1, SH = 1, rot = false;
  function size() {
    const w = innerWidth, h = innerHeight; rot = touch && h > w && w < 820; SW = rot ? h : w; SH = rot ? w : h; stage.style.width = SW + 'px'; stage.style.height = SH + 'px'; stage.style.transform = rot ? `translateX(${w}px) rotate(90deg)` : ''; stage.classList.toggle('short', SH < 460); stage.classList.toggle('narrow', SW < 800); stage.classList.toggle('tiny', SW < 720); stage.classList.toggle('low', SH < 380);
    R.setPixelRatio(pr); R.setSize(SW, SH, false); cam.aspect = SW / SH; cam.updateProjectionMatrix(); World.dust && (World.dust.material.uniforms.k.value = SH * pr * .9);
  }
  const loc = e => rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];

  // ---- الحالة
  let mode = 'load', view = 0, mdl, phys, pit, led = false, wipe = false, winT = 0, winD = false, snd = true, dustG = 0, inside = false, orbY = .6, orbP = .25, orbD = 7, dyno = null, autoRev = false, rigY = 0, rigV = 0, digs = 0, airT = 0, acc = 0, clock = 0, near = null, shake = 0;
  const inp = { gas: 0, brake: 0, hand: 0, steer: 0 }, key = {}, tch = { gas: 0, brake: 0, steer: 0, pad: false, hand: 0 }; let park = false, lookY = 0, lookP = 0, lookT = 0;
  const camP = new V3(), camL = new V3(), v1 = new V3(), v2 = new V3(), q1 = new T.Quaternion(), fwd = new V3(0, 0, 1);

  function setCar(k) {
    const P = phys; if (mdl) { pit.dispose(); scene.remove(mdl.root); } mdl = Car3D.build(k, S.col[k]); pit = Car3D.cockpit(mdl); scene.add(mdl.root);
    phys = new Car3D.Phys(Car3D.SPECS[k], tuneOf(k)); phys.auto = S.auto; if (P) { phys.place(P.p.x, P.p.z, Math.atan2(fwd.x, fwd.z)); phys.psi = phys.psiT = P.psiT; phys.drive = P.drive; } else phys.psi = phys.psiT = 35; phys.gear = 1; phys.on = true; mdl.setLed(led); mdl.paint.userData.dirt.value = S.dirt || .25; setView();
  }
  function setView() { const c = mode === 'garage' ? inside : mode === 'drive' && view === 1; mdl.ext.visible = !c; pit.G.visible = c; for (const w of mdl.wheels) w.piv.visible = !c; cam.near = c ? .06 : .4; cam.updateProjectionMatrix(); }
  function pose(m, p, dt) {
    m.root.position.copy(p.p); m.root.quaternion.copy(p.q); p.wh.forEach((w, i) => { const o = m.wheels[i]; o.piv.position.set(o.x, -.11 - (p.wh[i].c || 1 ? w.len : .5), o.z); o.piv.rotation.y = w.f ? p.steer : 0; o.sp.rotation.x = w.rot; });
  }

  // ---- الشلة
  const bots = []; function initBots() {
    [['راشد 25', 'salon', '#e6e2d8'], ['بو حمد', 'fatk', '#b7babd'], ['سالم', 'shas', '#d9cfb8'], ['حمد 90', 'fatk', '#6d1420']].forEach(([n, k, c], i) => { const m = Car3D.build(k, c); m.paint.userData.dirt.value = .5 + i * .12; scene.add(m.root); const p = new Car3D.Phys(Car3D.SPECS[k], { hp: 420, grip: 1.15, spring: 1.15, turbo: false }); p.on = true; p.gear = 1; p.drive = '4H'; p.psi = p.psiT = 13; const b = { n, m, p, tx: 0, tz: 0, t: 0, st: 0, i: { gas: 0, brake: 0, hand: 0, steer: 0 }, tag: mkTag(n) }; p.place(-30 + i * 7, 22 + (i % 2) * 5, 1.2); bots.push(b); });
  }
  function botAI(b, dt) {
    const p = b.p, P = phys.p, d = hypot(p.p.x - P.x, p.p.z - P.z), f = v1.set(0, 0, 1).applyQuaternion(p.q); b.t -= dt;
    if (d > 420 || p.p.y < World.height(p.p.x, p.p.z) - 3) { const a = Math.atan2(-fwd.x, -fwd.z) + (Math.random() - .5); p.place(P.x + sin(a) * 110, P.z + cos(a) * 110, a + PI); p.gear = 1; b.t = 0; return; }
    if (b.t <= 0 || hypot(b.tx - p.p.x, b.tz - p.p.z) < 12) { const a = Math.random() * 7, r = 35 + Math.random() * 75; b.tx = P.x + sin(a) * r + phys.v.x * 3; b.tz = P.z + cos(a) * r + phys.v.z * 3; b.t = 7 + Math.random() * 7; b.wait = Math.random() < .22 && d < 90 ? 3 + Math.random() * 4 : 0; }
    let tx = b.tx, tz = b.tz; if (d > 190) { tx = P.x; tz = P.z; } let e = Math.atan2(tx - p.p.x, tz - p.p.z) - Math.atan2(f.x, f.z); e = Math.atan2(sin(e), cos(e)); const ahead = (P.x - p.p.x) * f.x + (P.z - p.p.z) * f.z; if (d < 13 && ahead > 0) e = ((P.x - p.p.x) * f.z - (P.z - p.p.z) * f.x) > 0 ? -1 : 1;
    b.wait -= dt; const want = b.wait > 0 || (mode === 'title') ? 0 : clamp(15 - abs(e) * 7 + (d > 190 ? 7 : 0), 5, 22); b.i.steer = clamp(e * 1.5, -1, 1); b.i.gas = clamp((want - p.vf) * .25, 0, want ? 1 : 0); b.i.brake = want === 0 ? 1 : clamp((p.vf - want - 4) * .2, 0, .7);
    if (want && p.v.length() < 1) { b.st += dt; if (b.st > 2.2) p.sink = 0; if (b.st > 5) { b.st = 0; p.place(p.p.x + 2, p.p.z + 2, Math.random() * 6); } } else b.st = 0; if (p.up < .3) { b.up = (b.up || 0) + dt; if (b.up > 3) { b.up = 0; p.place(p.p.x, p.p.z, Math.atan2(f.x, f.z)); } } else b.up = 0;
  }
  function collide(a, b) {
    if (a.p.distanceToSquared(b.p) > 49) return; const fa = v1.set(0, 0, 1.25).applyQuaternion(a.q), fb = v2.set(0, 0, 1.25).applyQuaternion(b.q); for (const s of [1, -1]) for (const t of [1, -1]) { const dx = a.p.x + fa.x * s - b.p.x - fb.x * t, dy = a.p.y + fa.y * s - b.p.y - fb.y * t, dz = a.p.z + fa.z * s - b.p.z - fb.z * t, l = hypot(dx, dy, dz) || .01; if (l < 2.15) { const nx = dx / l, nz = dz / l, pen = (2.15 - l) / 2; a.p.x += nx * pen * .5; a.p.z += nz * pen * .5; b.p.x -= nx * pen * .5; b.p.z -= nz * pen * .5; const rv = (a.v.x - b.v.x) * nx + (a.v.z - b.v.z) * nz; if (rv < 0) { const j = -rv * .62; a.v.x += nx * j; a.v.z += nz * j; b.v.x -= nx * j; b.v.z -= nz * j; a.w.y += (fa.z * s * nx - fa.x * s * nz) * j * .08; b.w.y -= (fb.z * t * nx - fb.x * t * nz) * j * .08; if (a === phys || b === phys) { Snd.thud(-rv / 8); shake = max(shake, min(-rv / 10, .6)); } } } }
  }
  function walls(p) { const m = 2, x0 = SHOP.x0 - m, x1 = SHOP.x1 + m, z0 = SHOP.z0 - m, z1 = SHOP.z1 + m, P = p.p; if (P.x < x0 || P.x > x1 || P.z < z0 || P.z > z1) return; const d = [P.x - x0, x1 - P.x, P.z - z0, z1 - P.z], i = d.indexOf(min(...d)); if (i === 0) { P.x = x0; p.v.x = min(p.v.x, 0) * .5; } else if (i === 1) { P.x = x1; p.v.x = max(p.v.x, 0) * .5; } else if (i === 2) { P.z = z0; p.v.z = min(p.v.z, 0); } else { P.z = z1; p.v.z = max(p.v.z, 0); } }

  // ---- الأسماء فوق السيارات والطعوس
  function mkTag(n, c = '') { const e = document.createElement('div'); e.className = 'tag ' + c; e.textContent = n; $('tags').append(e); return { e, n, d: -1 }; }
  function tag(t, pos, show, pre) { if (!show) { if (t.v !== 0) { t.e.style.display = 'none'; t.v = 0; } return; } v2.copy(pos).project(cam); if (v2.z > 1 || abs(v2.x) > 1.1 || abs(v2.y) > 1.1) { if (t.v !== 0) { t.e.style.display = 'none'; t.v = 0; } return; } let X = (v2.x * .5 + .5) * SW, Y = (-v2.y * .5 + .5) * SH; if (Y < 112) { if (t.v !== 0) { t.e.style.display = 'none'; t.v = 0; } return; }
    for (let k = 0; k < 6; k++) { const o = placed.find(a => abs(a[0] - X) < 118 && abs(a[1] - Y) < 29); if (!o) break; Y = o[1] - 30; } placed.push([X, Y]); if (t.v !== 1) { t.e.style.display = ''; t.v = 1; } const d = round(pos.distanceTo(phys.p) / 5) * 5; if (d !== t.d) { t.d = d; t.e.textContent = `${t.n}  ${d} م`; } t.e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-100%)`; }
  const placed = []; const pTags = PEAKS.map(p => mkTag(p.name, 'pk'));

  let mT; function say(a, b = '', t = 2600) { const m = $('msg'); m.children[0].textContent = a; m.children[1].textContent = b; m.classList.add('v'); clearTimeout(mT); mT = setTimeout(() => m.classList.remove('v'), t); }
  function pay(n) { S.money += n; save(); cash(); Snd.cash(); } function cash() { $('cash').textContent = $('gcash').textContent = fmt(S.money); }

  // ---- الأزرار
  const I = { menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', engine: '<path d="M12 3v9M6.5 6.5a8 8 0 1011 0"/>', photo: '<path d="M4 7h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13" r="3.5"/>', led: '<path d="M4 5h16M6 9l-2 10M12 9v10M18 9l2 10"/>', sound: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/>', win: '<path d="M4 12l5-7h10v7zM4 12v7h15v-7M14 15h2"/>', wipe: '<path d="M4 7c5-3 11-3 16 0l-4 10H8zM12 17l4-9"/>', x4: '<circle cx="6" cy="5" r="2"/><circle cx="18" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/><path d="M8 5h8M8 19h8M12 5v14"/>', air: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/>', hide: '<path d="M6 15l6-6 6 6"/>', cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><path d="M9 14a3 3 0 105-2M14 10v2h-2"/>', p: '<circle cx="12" cy="12" r="6.5"/><path d="M10.5 15.5v-7h2a2 2 0 010 4h-2M3.5 6.5a10 10 0 000 11M20.5 6.5a10 10 0 010 11"/>' };
  const ic = k => `<svg viewBox="0 0 24 24">${I[k]}</svg>`; $('cam').innerHTML = ic('cam'); $('hb').innerHTML = ic('p');
  const BAR = [['bMenu', 'menu', 'القائمة', () => menu(true)], ['bEng', 'engine', 'المكينة', engine], ['bPh', 'photo', 'تصوير', photo], ['bLed', 'led', 'ليد', () => { led = !led; mdl.setLed(led); }], ['bSnd', 'sound', 'الصوت', () => { snd = !snd; Snd.set(snd); }], ['bWin', 'win', 'الدرايش', () => { winD = !winD; }], ['bWip', 'wipe', 'المسّاحات', () => { wipe = !wipe; }], ['b4', 'x4', 'الدبل', drive4], ['bAir', 'air', 'الهوا', () => { $('air').hidden = !$('air').hidden; }], ['bMin', 'hide', '', () => { $('bar').classList.toggle('min'); }]];
  $('bar').innerHTML = BAR.map(b => `<button id="${b[0]}" aria-label="${b[2] || 'إخفاء الشريط'}">${ic(b[1])}${b[2] ? `<span>${b[2]}</span>` : ''}</button>`).join(''); BAR.forEach(b => $(b[0]).onclick = () => { Snd.start(); Snd.click(); b[3](); ui(); });
  $('air').innerHTML = [35, 26, 18, 12].map(p => `<button data-p="${p}" aria-label="${p} psi">${p}</button>`).join(''); $('air').onclick = e => { const p = +e.target.dataset.p; if (p) air(p); };
  function air(p) { if (p === phys.psiT) return; Snd.hiss(p > phys.psiT); phys.psiT = p; $('air').hidden = true; S.hintAir = 1; ui(); }
  function engine() { phys.on = !phys.on; if (phys.on) { Snd.crank(); phys.rpm = 300; } }
  function drive4() { const o = ['2H', '4H', '4L'], n = o[(o.indexOf(phys.drive) + 1) % 3]; if (n === '4L' && phys.v.length() > 8) { phys.drive = '2H'; say('خفف السرعة عشان تعشّق 4L', '', 1600); } else phys.drive = n; }
  function gear(d) { if (d > 0 ? phys.gear < 5 : phys.gear > -1) { if (d < 0 && phys.gear === 0 && phys.vf > 3) return; if (d > 0 && phys.gear === 0 && phys.vf < -3) return; phys.gear += d; phys.shift = .16; autoRev = false; Snd.click(); } }
  function ui() {
    const on = (i, v) => $(i).classList.toggle('on', !!v); on('bEng', phys.on); on('bLed', led); on('bSnd', snd); on('bWin', winD); on('bWip', wipe); on('b4', phys.drive !== '2H'); on('bAir', phys.psiT < 35); $('b4').firstElementChild.outerHTML = phys.drive === '2H' ? ic('x4') : `<b>${phys.drive}</b>`; $('bAir').firstElementChild.outerHTML = phys.psiT === 35 ? ic('air') : `<b>${phys.psiT}</b>`; for (const b of $('air').children) b.classList.toggle('on', +b.dataset.p === phys.psiT); cash();
  }
  const hold = (id, f) => { const e = $(id); e.addEventListener('pointerdown', ev => { ev.preventDefault(); Snd.start(); try { e.setPointerCapture(ev.pointerId); } catch { } e.classList.add('on'); f(1); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, () => { e.classList.remove('on'); f(0); }); };
  hold('gas', v => tch.gas = v); hold('brk', v => tch.brake = v); $('gu').onclick = () => gear(1); $('gd').onclick = () => gear(-1);
  { let t0 = 0; const e = $('hb'); e.addEventListener('pointerdown', ev => { try { e.setPointerCapture(ev.pointerId); } catch { } t0 = performance.now(); tch.hand = 1; e.classList.add('on'); }); const up = () => { if (!tch.hand) return; tch.hand = 0; if (performance.now() - t0 < 230) park = !park; e.classList.toggle('on', park); }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); }
  { const e = $('pad'); let id = null; const mv = ev => { const x = loc(ev)[0], c = e.offsetLeft + e.offsetWidth / 2; tch.steer = -clamp((x - c) / 92, -1, 1); }; e.addEventListener('pointerdown', ev => { id = ev.pointerId; try { e.setPointerCapture(id); } catch { } tch.pad = true; Snd.start(); mv(ev); }); e.addEventListener('pointermove', ev => { if (ev.pointerId === id) mv(ev); }); const up = ev => { if (ev.pointerId === id) { id = null; tch.pad = false; tch.steer = 0; } }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); }
  { // سحب الشاشة يلف الكاميرا، إصبعين يقرّب
    const ps = new Map(), c = $('c'); let pd = 0; c.addEventListener('pointerdown', e => { ps.set(e.pointerId, loc(e)); try { c.setPointerCapture(e.pointerId); } catch { } $('air').hidden = true; pd = 0; });
    c.addEventListener('pointermove', e => { const o = ps.get(e.pointerId); if (!o) return; const n = loc(e), dx = n[0] - o[0], dy = n[1] - o[1]; ps.set(e.pointerId, n); if (ps.size === 2) { const [a, b] = [...ps.values()], d = hypot(a[0] - b[0], a[1] - b[1]); if (pd) orbD = clamp(orbD * pd / d, 3.6, 16); pd = d; return; } lookT = 2.2; const ins = mode === 'garage' ? inside : mode === 'drive' && view === 1; if (ins) { lookY = clamp(lookY + dx * .005, -2.3, 2.3); lookP = clamp(lookP + dy * .004, -.7, .6); } else { orbY -= dx * .006; lookY -= dx * .006; orbP = clamp(orbP + dy * .004, -.08, 1.2); lookP = clamp(lookP + dy * .003, -.25, .8); } });
    const up = e => { ps.delete(e.pointerId); pd = 0; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); stage.addEventListener('wheel', e => { if (e.target === c) orbD = clamp(orbD * (1 + e.deltaY * .001), 3.6, 16); }, { passive: true });
  }
  const camNext = () => { view = (view + 1) % 3; lookY = lookP = 0; setView(); }; $('cam').onclick = camNext;
  $('dig').onclick = () => { phys.sink = max(0, phys.sink - .22); Snd.dig(); for (const w of phys.wh) for (let i = 0; i < 5; i++) World.puff(w.cx, World.height(w.cx, w.cz) + .15, w.cz, (Math.random() - .5) * 4, 1.5 + Math.random() * 2, (Math.random() - .5) * 4, .4, .8, .6); if (phys.sink < .12) { say('طلعت', phys.psiT > 20 ? 'نزّل هوا التواير عشان ما تغرّز مرة ثانية' : 'خفيف على البترول'); } };
  $('flip').onclick = () => { phys.place(phys.p.x, phys.p.z, Math.atan2(fwd.x, fwd.z)); phys.gear = 1; autoRev = false; };
  $('ent').onclick = () => go(garage); $('tGo').onclick = () => { Snd.start(); go(() => start()); }; $('tGa').onclick = () => { Snd.start(); go(garage); };
  $('keys').textContent = touch ? 'اسحب الشاشة عشان تلف الكاميرا.' : 'الأسهم للقيادة، مسافة هاند بريك، C كاميرا، E و Q القير، 4 الدبل، T الهوا، F احفر.';
  function go(f) { $('fade').style.opacity = 1; setTimeout(() => { f(); $('fade').style.opacity = 0; }, 360); }
  const MAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'h' };
  addEventListener('keydown', e => { const m = MAP[e.code]; if (m && mode === 'drive' && $('menu').hidden) { key[m] = 1; e.preventDefault(); Snd.start(); return; } if (e.repeat) return; if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'photo') photo(); else if (mode === 'drive') menu($('menu').hidden); return; } if (mode !== 'drive' || !$('menu').hidden) return; const B = { KeyC: camNext, KeyE: () => gear(1), KeyQ: () => gear(-1), Digit4: () => $('b4').click(), KeyL: () => $('bLed').click(), KeyH: () => Snd.horn(), KeyI: () => $('bEng').click(), KeyV: () => $('bWip').click(), KeyG: () => $('bWin').click(), KeyF: () => { if (!$('dig').hidden) $('dig').click(); }, KeyR: () => $('flip').onclick(), KeyT: () => { const a = [35, 26, 18, 12]; air(a[(a.indexOf(phys.psiT) + 1) % 4]); } }[e.code]; if (B) B(); });
  addEventListener('keyup', e => { const m = MAP[e.code]; if (m) key[m] = 0; }); addEventListener('blur', () => { for (const k in key) key[k] = 0; }); document.addEventListener('visibilitychange', () => Snd.suspend(document.hidden)); document.addEventListener('contextmenu', e => e.preventDefault());

  // ---- الأوضاع
  function show(m) { mode = m; $('msg').classList.remove('v'); $('hud').hidden = m !== 'drive'; $('gar').hidden = m !== 'garage'; $('title').hidden = m !== 'title'; $('ph').hidden = m !== 'photo'; $('tags').hidden = m === 'garage' || m === 'title'; $('menu').hidden = true; setView(); }
  function start(x = 5, z = -6, yaw = .25) { Garage.light(false); World.hemi.visible = true; applyTime(S.time); phys.place(x, z, yaw); phys.gear = 1; phys.on = true; park = false; $('hb').classList.remove('on'); autoRev = false; lookY = lookP = 0; World.tiles(x, z, true); show('drive'); camP.set(0, 0, 0); ui(); if (!S.hintAir) setTimeout(() => mode === 'drive' && !S.hintAir && say('نزّل الهوا قبل الرمل', 'اضغط الهوا واختر 12 أو 18، وعشّق الدبل', 5200), 1200); }
  function applyTime(k) { S.time = k; World.setTime(k, R); Garage.out(k === 'night' ? 90 : k === 'sunset' ? 30 : 0); save(); }
  function photo() { if (mode === 'photo') { show('drive'); ui(); return; } orbY = Math.atan2(fwd.x, fwd.z) + 2.5; orbP = .16; orbD = 7; show('photo'); phUI(); }
  let phT; function phUI() { $('phb').innerHTML = Object.entries(World.TIMES).map(([k, t]) => `<button data-t="${k}" class="${S.time === k ? 'on' : ''}">${t.ar}</button>`).join('') + '<button data-h>إخفاء الأزرار</button><button data-x>رجوع</button>'; } $('phb').onclick = e => { const d = e.target.dataset; if (d.t) { applyTime(d.t); phUI(); } else if ('h' in d) { $('ph').classList.add('hide'); clearTimeout(phT); phT = setTimeout(() => $('ph').classList.remove('hide'), 5000); } else if ('x' in d) photo(); };
  function menu(v) {
    const m = $('menu'); m.hidden = !v; if (!v) return; const seg = (a, cur, n) => `<div class="seg" data-n="${n}">${a.map(([k, t]) => `<button data-k="${k}" class="${k === cur ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    m.innerHTML = `<div class="in"><div><h2>القائمة</h2><button class="it main" data-a="x">كمّل</button><button class="it" data-a="g">الورشة</button><button class="it" data-a="r">رجّعني للشارع</button>${seg([['auto', 'أوتوماتيك'], ['man', 'عادي']], S.auto ? 'auto' : 'man', 'gear')}${seg(Object.entries(World.TIMES).map(([k, t]) => [k, t.ar]), S.time, 'time')}${seg([['hi', 'جودة عالية'], ['lo', 'أخف وأسرع']], S.hi ? 'hi' : 'lo', 'q')}</div><div><h2>الطعوس</h2>${PEAKS.map((p, i) => `<button class="it" data-p="${i}"><span>${p.name}<small>ارتفاع ${round(p.H)} متر${S.best[i] ? ` · أفضل وقت ${S.best[i].toFixed(1)} ث` : ''}</small></span><span class="n">${S.done[i] ? '✓' : fmt(p.pay) + ' AED'}</span></button>`).join('')}<small>اضغط على الطعس ونوديك تحته.</small></div></div>`;
  }
  $('menu').onclick = e => { const b = e.target.closest('button'); if (!b) return; Snd.click(); const a = b.dataset.a, n = b.parentElement.dataset.n; if (a === 'x') menu(false); else if (a === 'g') go(garage); else if (a === 'r') go(() => start(World.roadX(phys.p.z), phys.p.z, 0)); else if (b.dataset.p) { const p = PEAKS[b.dataset.p], l = hypot(p.x, p.z), d = p.R * 1.95, x = p.x - p.x / l * d, z = p.z - p.z / l * d; go(() => start(x, z, Math.atan2(p.x, p.z))); } else if (n === 'gear') { S.auto = phys.auto = b.dataset.k === 'auto'; save(); menu(true); } else if (n === 'time') { applyTime(b.dataset.k); menu(true); } else if (n === 'q') { S.hi = b.dataset.k === 'hi'; quality(); save(); menu(true); } };
  function quality() { pr = S.hi ? min(devicePixelRatio || 1, 2) : min(devicePixelRatio || 1, 1); size(); }

  // ---- الورشة
  let tab = 'eng'; function garage() { inside = false; dyno = null; World.setTime('night', R); World.hemi.intensity = .9; Garage.out(60); Garage.light(true); World.tiles(SHOP.x, 0, true); phys.place(SHOP.x, 0, -PI / 2); phys.p.y = .93; phys.q.setFromAxisAngle(v1.set(0, 1, 0), -PI / 2); phys.wh.forEach(w => { w.len = .34; w.om = 0; }); phys.steer = 0; phys.rpm = 0; phys.on = false; orbY = .85; orbP = .16; orbD = 7.2; lookY = lookP = 0; show('garage'); Garage.draw([], hpOf(S.car), hpOf(S.car), hpOf(S.car) / Car3D.SHMAX); gui(); }
  function gui() {
    const h = hpOf(S.car), sp = Car3D.SPECS[S.car]; $('ghp').textContent = h; $('gst').textContent = 'stock ' + sp.hp; $('gtq').textContent = round(h / Car3D.SHMAX) + ' Nm'; cash(); $('gIn').textContent = inside ? 'برّا' : 'داخل'; $('gb').hidden = inside; $('dy').style.bottom = inside ? '24px' : ''; $('tabs').innerHTML = [['eng', 'المكينة'], ['ch', 'التواير والسسبنشن'], ['col', 'اللون والغسيل'], ['cars', 'السيارات']].map(t => `<button data-t="${t[0]}" class="${t[0] === tab ? 'on' : ''}">${t[1]}</button>`).join('');
    const it = (id, n, own, price, note = '') => `<button data-i="${id}" class="${own ? 'on' : S.money < price ? 'no' : ''}"><b>${n}</b><span>${note}${own ? 'مركّب' : `<span class="n">${fmt(price)} AED</span>`}</span></button>`, u = ups();
    $('its').innerHTML = tab === 'eng' ? Object.entries(UP).map(([k, d]) => it(k, `${d[0]} <span class="n">+${d[1]} hp</span>`, u[k], d[2])).join('') : tab === 'ch' ? it('tyres', 'تواير رملية', u.tyres, 15000) + it('susp', 'سسبنشن قوي', u.susp, 20000) : tab === 'col' ? `<button data-i="wash"><b>غسيل</b><span class="n">50 AED</span></button>` + Object.entries(COLORS).map(([c, n]) => `<button data-c="${c}" class="${(S.col[S.car] || sp.color) === c ? 'on' : ''}"><i style="background:${c}"></i><b>${n}</b></button>`).join('') : Object.entries(Car3D.SPECS).map(([k, s]) => `<button data-v="${k}" class="${k === S.car ? 'on' : !S.own[k] && S.money < s.price ? 'no' : ''}"><b>${s.ar}</b><span>${s.sub}</span><span>${k === S.car ? 'معك الحين' : S.own[k] ? 'اختر' : `<span class="n">${fmt(s.price)} AED</span>`}</span></button>`).join('');
  }
  const poor = n => { say('فلوسك ما تكفي', `ناقصك ${fmt(n - S.money)} درهم، اطلع الطعوس واجمع`); };
  $('tabs').onclick = e => { if (e.target.dataset.t) { tab = e.target.dataset.t; Snd.start(); Snd.click(); gui(); } };
  $('its').onclick = e => { const b = e.target.closest('button'); if (!b || dyno) return; Snd.start(); const { i, c, v } = b.dataset, u = ups(); if (c) { S.col[S.car] = c; mdl.paint.color.set(c); Snd.click(); } else if (v) { if (v !== S.car) { const s = Car3D.SPECS[v]; if (!S.own[v]) { if (S.money < s.price) return poor(s.price); S.money -= s.price; S.own[v] = 1; Snd.cash(); } S.car = v; setCar(v); garage(); } } else if (i === 'wash') { if (S.money < 50) return poor(50); S.money -= 50; S.dirt = dustG = 0; mdl.paint.userData.dirt.value = 0; Snd.hiss(); } else if (!u[i]) { const pr = UP[i] ? UP[i][2] : i === 'tyres' ? 15000 : 20000; if (S.money < pr) return poor(pr); S.money -= pr; u[i] = 1; phys.tune = tuneOf(S.car); Snd.cash(); say(UP[i] ? `+${UP[i][1]} حصان` : 'تم التركيب', '', 1500); } save(); gui(); };
  $('gGo').onclick = () => go(() => { start(-36, 0, PI / 2); }); $('gIn').onclick = () => { inside = !inside; lookY = lookP = 0; setView(); gui(); };
  $('dy').onclick = () => { Snd.start(); if (dyno) { endDyno(); return; } phys.on = true; phys.rpm = 300; Snd.crank(); dyno = { t: -1, pts: [], mx: 0 }; $('dy').textContent = 'وقّف'; $('dy').classList.add('on'); };
  function endDyno() { if (dyno.mx) say(`${round(dyno.mx)} حصان`, 'أقصى قوة على الدينو'); dyno = null; phys.on = false; $('dy').textContent = 'شغّل الدينو'; $('dy').classList.remove('on'); }

  // ---- الحلقة
  const gaugeD = {}; let thrV = 0; function cockpitData() { return Object.assign(gaugeD, { steer: -phys.steer * (1.0), rpm: phys.rpm, kmh: dyno ? dyno.k : abs(phys.vf || 0) * 3.6, gear: dyno ? 4 : phys.gear < 0 ? 'R' : phys.gear || 'N', psi: round(phys.psi), drive: phys.drive, boost: phys.boost, hp: max(0, phys.hp || 0), led, wipe, ax: phys.ax, ay: phys.ay }); }
  let climb = null;
  function drive(dt) {
    const k = key, th = max(k.u || 0, tch.gas), br = max(k.d || 0, tch.brake); let gas = th, brake = br; const st = tch.pad ? tch.steer : (k.l ? 1 : 0) - (k.r ? 1 : 0); inp.steer += (st - inp.steer) * min(1, dt * (tch.pad ? 16 : st ? 3.4 : 7));
    if (S.auto) { if (br && !th && phys.gear > 0 && phys.vf < .8) { phys.gear = -1; autoRev = true; } else if (autoRev && th && phys.vf > -1) { phys.gear = 1; autoRev = false; } if (autoRev) { gas = br; brake = th; } }
    inp.gas += (gas - inp.gas) * min(1, dt * 9); inp.brake += (brake - inp.brake) * min(1, dt * 12); inp.hand = tch.hand || park || k.h ? 1 : 0; if (!phys.on && gas > .3) { phys.on = true; phys.rpm = 300; Snd.crank(); ui(); }
    acc = min(acc + dt, .1); const H = 1 / 120; let hit = 0; while (acc >= H) { acc -= H; phys.step(H, inp); hit = max(hit, phys.hit); for (const b of bots) b.p.step(H, b.i); } walls(phys); for (let i = 0; i < bots.length; i++) { walls(bots[i].p); collide(phys, bots[i].p); for (let j = 0; j < i; j++) collide(bots[i].p, bots[j].p); }
    if (hit > 2.2) { Snd.thud(hit / 9); shake = max(shake, min(hit / 12, .8)); }
    if (phys.air > .1) airT = phys.air; else if (airT) { if (airT > .75 && phys.up > .6) { const n = round(airT * 10) * 100; pay(n); say('طيران', `${airT.toFixed(1)} ثانية  +${fmt(n)}`, 1700); } airT = 0; }
    // فوق الطعس
    PEAKS.forEach((p, i) => { const d = hypot(phys.p.x - p.x, phys.p.z - p.z); if (d < p.R * 1.7 && d > p.R * 1.2 && (!climb || climb.i !== i)) climb = { i, t: clock }; if (p.arm === undefined) p.arm = true; if (d > p.R * 1.5) { p.arm = true; } if (p.arm && d < 9 && phys.cont > 1) { p.arm = false; const first = !S.done[i], n = first ? p.pay : p.pay * .2, t = climb && climb.i === i ? clock - climb.t : 0; S.done[i] = 1; if (t > 2 && (!S.best[i] || t < S.best[i])) S.best[i] = t; climb = null; pay(n); say('الله يبارك', `فوق ${p.name}  +${fmt(n)}${t > 2 ? `  ·  ${t.toFixed(1)} ث` : ''}`, 3600); } });
    const stuck = phys.sink > .55 && phys.v.length() < 1.2; if (stuck !== !$('dig').hidden) { $('dig').hidden = !stuck; if (stuck) say('غرّزت', 'احفر، نزّل الهوا، وجرّب على ورا'); } digs = phys.up < .35 && phys.v.length() < 2.5 ? digs + dt : 0; const fl = digs > .8; if (fl === $('flip').hidden) $('flip').hidden = !fl; const en = phys.p.x < -40 && phys.p.x > -50 && abs(phys.p.z) < 6; if (en === $('ent').hidden) $('ent').hidden = !en;
    if (!phys.road) dustG = min(1, dustG + dt * .004 * min(phys.v.length(), 15)); S.dirt = max(S.dirt || 0, dustG * .9); mdl.paint.userData.dirt.value = max(.06, S.dirt); const dm = pit.dust; dm.opacity = clamp(dm.opacity + (phys.road ? 0 : dt * .0045 * min(phys.v.length(), 20)) - (wipe ? dt * .5 : 0), .04, .62);
  }
  let fxT = 0; function fx(dt) {
    fxT += dt; const em = fxT > .025; if (em) fxT = 0; for (const [p, id, me] of [[phys, 'me', 1], ...bots.map((b, i) => [b.p, 'b' + i, 0])]) {
      const f = v1.set(0, 0, 1).applyQuaternion(p.q), sp = p.v.length(); p.wh.forEach((w, i) => { if (!w.c) { World.addTrack(id + i, w.cx, w.cz, f.x, f.z, .15, 0); return; } const a = w.road ? (abs(w.sl) > 2.5 ? .8 : 0) : 1; if (!w.f || abs(p.steer) > .06) World.addTrack(id + i, w.cx, w.cz, p.v.x || f.x, p.v.z || f.z, .155, a); if (!em || w.road) return; const s = abs(w.sl), q = min((s * .14 + sp * .028) * (w.f ? .5 : 1), 1); if (q > .06 && Math.random() < q * (me ? .8 : .4)) { const gy = World.height(w.cx, w.cz), k = -Math.sign(w.sl || 1) * min(s, 9) * .45; World.puff(w.cx + (Math.random() - .5) * .3, gy + .1, w.cz + (Math.random() - .5) * .3, f.x * k + p.v.x * .3, .7 + min(s, 9) * .33 + sp * .04, f.z * k + p.v.z * .3, .5 + q * 1.1, 1 + Math.random() * 1.2, .16 + q * .44); } });
    }
  }
  function camera(dt) {
    shake *= 1 - min(1, dt * 6); const sh = shake * .1; let fov = 55; const b = mdl.root;
    const cab = mode === 'garage' ? inside : mode === 'drive' && view === 1;
    if (cab) {
      b.updateMatrixWorld(); const a = phys; rigV += (-rigY * 130 - rigV * 14 + clamp(-(a.p.y - (a.py || a.p.y)) * 0, -1, 1)) * dt; v1.copy(pit.eye).sub(v2.set(0, Car3D.CG, 0)); const g = mode === 'drive' ? 1 : 0; v1.x += clamp(a.ay * .006, -.05, .05) * g; v1.z += clamp(-a.ax * .005, -.06, .05) * g; cam.position.copy(v1).applyQuaternion(b.quaternion).add(b.position); if (!lookT) { lookY *= 1 - min(1, dt * 3); lookP *= 1 - min(1, dt * 3); }
      cam.quaternion.copy(b.quaternion).multiply(q1.setFromEuler(new T.Euler(lookP - .07 + (Math.random() - .5) * sh, PI + lookY + a.steer * .22 * g, clamp(a.ay * .004, -.04, .04) * g, 'YXZ'))); fov = SW / SH > 1.4 ? 56 : 68;
    } else if (mode === 'drive') {
      const sp = phys.v.length(); if (view === 2) { v1.set(0, .62, 1.15).applyQuaternion(b.quaternion).add(b.position); cam.position.copy(v1); cam.quaternion.copy(b.quaternion).multiply(q1.setFromEuler(new T.Euler(-.05, PI, 0, 'YXZ'))); fov = 68; }
      else {
        const hx = fwd.x, hz = fwd.z, l = hypot(hx, hz) || 1; if (sp > 3 && phys.vf > 0) v1.set(lerp(hx / l, phys.v.x / sp, .45), 0, lerp(hz / l, phys.v.z / sp, .45)).normalize(); else v1.set(hx / l, 0, hz / l); const a = Math.atan2(v1.x, v1.z); if (camP.lengthSq() === 0) rigY = a; rigY += Math.atan2(sin(a - rigY), cos(a - rigY)) * min(1, dt * 4.2); if (!lookT) { const k = 1 - min(1, dt * 2.5); lookY = Math.atan2(sin(lookY), cos(lookY)) * k; lookP *= k; } const A = rigY + lookY, D = orbD * .92 + sp * .035, P = .25 + lookP; camL.copy(phys.p); v2.set(phys.p.x - sin(A) * cos(P) * D, 0, phys.p.z - cos(A) * cos(P) * D); const ty = phys.p.y + .75 + sin(P) * D; v2.y = max(ty, World.height(v2.x, v2.z) + .75, World.height((v2.x + phys.p.x) / 2, (v2.z + phys.p.z) / 2) + .6);
        if (camP.lengthSq() === 0) camP.copy(v2); camP.x = v2.x; camP.z = v2.z; camP.y += (v2.y - camP.y) * min(1, dt * 9); cam.position.copy(camP); cam.position.x += (Math.random() - .5) * sh; cam.position.y += (Math.random() - .5) * sh; cam.lookAt(camL.x + sin(A) * 1.5, camL.y + .75, camL.z + cos(A) * 1.5); fov = 52 + min(sp * .38, 14);
      }
    } else {
      if (mode === 'title') orbY += dt * .05; const D = mode === 'title' ? 8.2 : orbD, P = orbP; cam.position.set(phys.p.x + sin(orbY) * cos(P) * D, phys.p.y + .1 + sin(P) * D, phys.p.z + cos(orbY) * cos(P) * D); if (mode === 'garage') { cam.position.x = clamp(cam.position.x, SHOP.x0 + .5, SHOP.x1 - .6); cam.position.z = clamp(cam.position.z, SHOP.z0 + 1.1, SHOP.z1 - .6); cam.position.y = clamp(cam.position.y, .35, 6); } else cam.position.y = max(cam.position.y, World.height(cam.position.x, cam.position.z) + .4); cam.lookAt(phys.p.x, phys.p.y + (mode === 'garage' ? -.25 : .1), phys.p.z); fov = 46; if (mode === 'title') { cam.updateMatrixWorld(); cam.setViewOffset(SW, SH, SW * .2, 0, SW, SH); }
    } if (mode !== 'title' && cam.view && cam.view.enabled) cam.clearViewOffset(); if (SW / SH < 1) fov = min(fov * 1.25, 78); if (abs(cam.fov - fov) > .05) { cam.fov += (fov - cam.fov) * (cab ? 1 : min(1, dt * 5)); cam.updateProjectionMatrix(); }
  }
  let fr = 0, perfT = 0, perfN = 0, last = 0, hudT = 0;
  function frame(now) {
    requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; tick(min(raw, .05));
    if (!document.hidden && raw < .5) { perfT += raw; perfN++; if (perfN === 90) { const a = perfT / 90; if (a > .030 && pr > .75) { pr = max(.75, pr * .82); size(); } perfT = perfN = 0; } }
  }
  function tick(dt) {
    fr++; clock += dt; const paused = mode === 'drive' && !$('menu').hidden; lookT = max(0, lookT - dt); let thr = 0;
    if (mode === 'drive' && !paused) { for (const b of bots) botAI(b, dt); drive(dt); fx(dt); thr = inp.gas; }
    else if (mode === 'title') { inp.gas = inp.steer = 0; inp.brake = 1; inp.hand = 1; acc = min(acc + dt, .1); while (acc >= 1 / 120) { acc -= 1 / 120; phys.step(1 / 120, inp); for (const b of bots) { b.i.brake = b.i.hand = 1; b.p.step(1 / 120, b.i); } } for (const b of bots) b.i.hand = 0; }
    else if (mode === 'garage') { let om = 0; if (dyno) { const d = dyno; d.t += dt; if (d.t < 0) phys.rpm = lerp(phys.rpm, 950, dt * 4); else { const r = d.t < 6.2 ? 1000 + d.t / 6.2 * 5000 : max(900, phys.rpm - dt * 3500); phys.rpm = r; if (d.t < 6.2) { thr = 1; phys.boost = phys.tune.turbo ? clamp((r - 1500) / 2000, 0, 1) : 0; const tq = hpOf(S.car) / Car3D.SHMAX * Car3D.tqShape(r), h = tq * r / 7127; phys.hp = h; d.mx = max(d.mx, h); d.pts.push([r, h]); if (fr % 2) Garage.draw(d.pts, h, Car3D.SPECS[S.car].hp, tq); shake = .05 + h / 9000; } else { phys.boost *= .9; if (d.t > 8) { Garage.draw(d.pts, d.mx, Car3D.SPECS[S.car].hp, d.mx / Car3D.SHMAX); endDyno(); } } } if (dyno) { dyno.k = phys.rpm / 42; om = phys.rpm / 9.55 / 4.1; } } else { phys.rpm = max(0, phys.rpm - 2500 * dt); phys.boost = 0; } phys.wh.forEach((w, i) => { if (i > 1 || phys.drive !== '2H') w.rot += om * dt; }); Garage.roll(phys.wh[2].rot * 3); phys.ax = phys.ay = phys.vf = 0; }
    fwd.set(0, 0, 1).applyQuaternion(phys.q); pose(mdl, phys); for (const b of bots) { pose(b.m, b.p); b.m.root.visible = mode !== 'garage'; b.m.tail.emissiveIntensity = b.i.brake > .2 ? 2.2 : .2; b.m.head.emissiveIntensity = World.time === 'night' ? 3 : .2; }
    mdl.tail.emissiveIntensity = inp.brake > .2 && mode === 'drive' ? 2.6 : World.time === 'night' ? .8 : .15; mdl.head.emissiveIntensity = phys.on && World.time !== 'day' ? 3.2 : .1; heads.visible = mode !== 'garage' && World.time === 'night'; if (heads.visible) { heads.position.set(0, .15, 2.4).applyQuaternion(phys.q).add(phys.p); heads.target.position.set(0, -1.6, 22).applyQuaternion(phys.q).add(phys.p); heads.target.updateMatrixWorld(); }
    winT += ((winD ? 1 : 0) - winT) * min(1, dt * 3.5); mdl.glassF.position.y = -winT * .5; camera(dt); cam.updateMatrixWorld(); if (pit.G.visible) pit.update(dt, cockpitData());
    World.update(paused ? 0 : dt, phys.p, cam, mode === 'garage'); if (mode === 'garage') World.hemi.intensity = .9; else World.hemi.intensity = World.TIMES[World.time].hi;
    if (mode === 'drive' || mode === 'photo') { placed.length = 0; const sh = mode === 'drive'; for (const b of bots) { v1.copy(b.p.p); v1.y += 2; tag(b.tag, v1, sh); } PEAKS.forEach((p, i) => { v1.set(p.x, p.y + 8, p.z); const d = v1.distanceTo(phys.p); tag(pTags[i], v1, sh && d < 1100); }); }
    if (mode === 'drive' && (hudT -= dt) < 0) { hudT = .06; $('kmh').textContent = round(abs(phys.vf) * 3.6); const r = phys.rpm / 6200; $('rb').firstChild.style.transform = `scaleX(${clamp(r, 0, 1)})`; $('rb').firstChild.style.background = r > .88 ? '#ff3b30' : '#fff'; $('gn').textContent = phys.gear < 0 ? 'R' : phys.gear || 'N'; const a = round(phys.psi); $('inf').textContent = a === phys.psiT ? a + ' psi' : `${a} > ${phys.psiT} psi`; const s = -phys.steer / .59, kx = tch.pad ? -tch.steer : clamp(s, -1, 1); $('kn').style.transform = `translateX(${kx * 48}px)`; }
    Snd.engine({ rpm: paused ? 0 : phys.rpm, thr, on: phys.on, cyl: mdl.spec.snd, inside: pit.G.visible, open: winD, speed: paused || mode !== 'drive' ? 0 : phys.v.length(), boost: phys.boost, sand: mode === 'drive' && !paused && phys.cont && !phys.road ? clamp(phys.v.length() / 22 + phys.slip / 14, 0, 1) : 0, exh: ups().exhaust ? 1 : 0 });
    if (pit.G.visible && fr % 3 === 0) { const a = pit.G.visible; pit.G.visible = false; rear.position.set(0, .75, -1.2).applyQuaternion(phys.q).add(phys.p); rear.quaternion.copy(phys.q); rear.updateMatrixWorld(); R.shadowMap.autoUpdate = false; R.setRenderTarget(pit.rt); R.render(scene, rear); R.setRenderTarget(null); R.shadowMap.autoUpdate = true; pit.G.visible = a; }
    R.render(scene, cam);
  }
  const heads = new T.SpotLight(0xfff0d2, 420, 95, .5, .7, 1.25); scene.add(heads, heads.target); heads.visible = false;

  // ---- التشغيل
  const wait = () => new Promise(r => setTimeout(r, 20)), bar = async (v, t) => { $('load').querySelector('i').style.width = v + '%'; if (t) $('lt').textContent = t; await wait(); };
  async function boot(data) {
    await bar(10); try { await Promise.race([Promise.all([document.fonts.load('800 20px Alexandria', 'طعوس'), document.fonts.load('700 20px Montserrat')]), new Promise(r => setTimeout(r, 2500))]); } catch { }
    await bar(25, 'نفرش الرمل'); World.init(scene); World.setTime(S.time, R); await bar(45, 'نبني الورشة'); Garage.init(scene); await bar(60, 'نجهّز السيارة'); dustG = S.dirt || .3; S.dirt = dustG; setCar(S.car); phys.place(40, 62, 2.2); mode = 'title'; await bar(75, 'ننادي الشلة'); initBots(); bots.forEach((b, i) => b.p.place(49 + i * 5.5, 70 - (i % 2) * 7 + i * 2, 2.0 + i * .2)); World.tiles(40, 62, true); World.props(40, 62); await bar(92); size(); addEventListener('resize', size); applyTime(S.time); orbY = .2; orbP = .1; show('title'); ui();
    const p = data && data.p; if (p) start(...p); tick(.016); $('load').remove(); last = performance.now(); requestAnimationFrame(frame);
  }
  window.__taos = { get phys() { return phys; }, get mode() { return mode; }, get bots() { return bots; }, S, key, tick, start, garage, set view(v) { view = v; setView(); }, get mdl() { return mdl; }, R };
  const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => mode === 'drive' ? { p: [phys.p.x, phys.p.z, Math.atan2(fwd.x, fwd.z)] } : {});
  if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
})();
