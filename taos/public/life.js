// أول دقيقة، تحدي اليوم، والبر الحي: مخيمات وجِمال
'use strict';
const Life = (() => {
  const T = THREE, V3 = T.Vector3, { clamp, lerp, rng, height } = World, { min, max, abs, PI, sin, cos, hypot, round, floor } = Math, $ = id => document.getElementById(id);
  let g, beam; const v1 = new V3(), M = new T.Matrix4(), Q = new T.Quaternion(), P0 = new V3(), S1 = new V3(1, 1, 1), E = new T.Euler();

  // ---- مجسمات ملونة بمادة وحدة عشان تنرسم مرة وحدة
  const col = (q, c) => { q = q.index ? q.toNonIndexed() : q; const k = new T.Color(c), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); q.setAttribute('color', new T.BufferAttribute(a, 3)); return q; };
  function bake(l) { let n = 0; for (const q of l) n += q.attributes.position.count; const r = new T.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(n * 3); let o = 0; for (const q of l) { a.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } r.setAttribute(k, new T.BufferAttribute(a, 3)); } for (const q of l) q.dispose(); return r; }
  const ball = (r, x, y, z, a = 1, b = 1, c = 1, s = 12) => new T.SphereGeometry(r, s, max(6, s * .7 | 0)).scale(a, b, c).translate(x, y, z), cyl = (a, b, h, s = 8) => new T.CylinderGeometry(a, b, h, s), box = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);

  // ---- الجِمال
  const HERD = [[150, -150, 4], [-330, 190, 3], [420, 420, 3]], camels = []; let cBody, cLeg;
  function initCamels() {
    const f = '#d9b081', d = '#b98a5a', neck = new T.CatmullRomCurve3([new V3(0, 1.42, .72), new V3(0, 1.3, 1.12), new V3(0, 1.62, 1.5), new V3(0, 2.14, 1.66)]), tube = new T.TubeGeometry(neck, 12, .15, 9), p = tube.attributes.position;
    for (let i = 0; i <= 12; i++) { const c = neck.getPointAt(i / 12), k = 1.25 - .55 * i / 12; for (let j = 0; j <= 9; j++) { const o = i * 10 + j; p.setXYZ(o, c.x + (p.getX(o) - c.x) * k, c.y + (p.getY(o) - c.y) * k, c.z + (p.getZ(o) - c.z) * k); } } tube.computeVertexNormals();
    // الجسم قطعة وحدة: البطن والسنام يطلعون من نفس الانحناء
    const torso = () => { const q = new T.SphereGeometry(1, 20, 16), p = q.attributes.position, c = new Float32Array(p.count * 3), A = new T.Color(f), B = new T.Color(d), K = new T.Color(); q.rotateX(PI / 2); for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const r = Math.sqrt(max(0, 1 - z * z)) || .001, u = y / r, e = max(0, 1 - z * z) ** .32, h = Math.exp(-(((z + .1) / .34) ** 2)), up = max(0, u); const Y = 1.42 + u * e * (u > 0 ? .4 : .42 - .1 * max(0, -z)) + h * .52 * up ** 1.4, X = x / r * e * .4 * (1 - .5 * h * up); p.setXYZ(i, X, Y, z * .98); K.copy(A).lerp(B, clamp((Y - 1.85) / .4, 0, 1) * .75); c.set([K.r, K.g, K.b], i * 3); } q.setAttribute('color', new T.BufferAttribute(c, 3)); q.computeVertexNormals(); return q.toNonIndexed(); };
    const body = bake([torso(), col(ball(.27, 0, 1.38, .7, .95, 1.1, .9), f), col(tube, f), col(ball(.13, 0, 2.2, 1.72, .9, 1, 1.1), f), col(ball(.1, 0, 2.13, 1.93, .78, .78, 1.5), f), col(ball(.055, 0, 2.07, 2.06, 1, .7, .8), d), col(ball(.035, .09, 2.32, 1.64, .6, 1.4, .7, 6), d), col(ball(.035, -.09, 2.32, 1.64, .6, 1.4, .7, 6), d), col(ball(.02, .1, 2.22, 1.8, 1, 1, 1, 6), '#15100c'), col(ball(.02, -.1, 2.22, 1.8, 1, 1, 1, 6), '#15100c'), col(cyl(.02, .035, .6, 5).rotateX(-.25).translate(0, 1.2, -.9), d), col(ball(.05, 0, .9, -.97, 1, 1.6, 1, 6), '#5b3d22')]);
    const leg = bake([col(new T.LatheGeometry([[.0, -1.27], [.085, -1.265], [.1, -1.22], [.06, -1.14], [.045, -.95], [.05, -.72], [.078, -.62], [.07, -.52], [.085, -.35], [.13, -.12], [.16, .08], [.12, .24], [0, .3]].map(q => new T.Vector2(...q)), 10), f), col(ball(.03, 0, -1.24, .09, 1.6, .9, 1, 6), d)]);
    const m = new T.MeshLambertMaterial({ vertexColors: true }); let n = 0; HERD.forEach(([x, z, c], h) => { for (let i = 0; i < c; i++) { const r = rng(h * 50 + i + 3), X = x + (r() - .5) * 24, Z = z + (r() - .5) * 24, o = { h, x: X, z: Z, yaw: r() * 6, sp: 0, want: 0, t: r() * 8, tx: X, tz: Z, ph: r() * 6, s: i === c - 1 ? .62 : .95 + r() * .15, sol: [X, Z, .55, 0, 0] }; camels.push(o); World.extra.push(o.sol); n++; } });
    cBody = new T.InstancedMesh(body, m, n); cLeg = new T.InstancedMesh(leg, m, n * 4); const c = new T.Color(); camels.forEach((o, i) => { const k = .82 + (i * .37 % 1) * .4; c.setRGB(k, k * .97, k * .93); cBody.setColorAt(i, c); for (let j = 0; j < 4; j++) cLeg.setColorAt(i * 4 + j, c); });
    for (const q of [cBody, cLeg]) { q.castShadow = true; q.frustumCulled = false; g.scene.add(q); } place(0);
  }
  function place(dt) {
    const P = g.phys, near = []; camels.forEach((o, i) => {
      const d = P ? hypot(P.p.x - o.x, P.p.z - o.z) : 999; if (d < 380) near.push(o); if (dt && d > 380) return; const sp = P ? P.v.length() : 0; o.t -= dt;
      if (dt && d < 8 + sp * .9 && sp > 2) { const a = Math.atan2(o.x - P.p.x, o.z - P.p.z); o.tx = o.x + sin(a) * 26; o.tz = o.z + cos(a) * 26; o.want = 6.2; o.t = 3; }
      else if (o.t <= 0) { const H = HERD[o.h], a = Math.random() * 7, r = Math.random() * 26; o.tx = H[0] + sin(a) * r; o.tz = H[1] + cos(a) * r; o.want = Math.random() < .45 ? 0 : 1; o.t = 6 + Math.random() * 9; }
      if (hypot(o.tx - o.x, o.tz - o.z) < 2) o.want = 0; o.sp += (o.want - o.sp) * min(1, dt * 2); if (o.sp > .05) { const e = Math.atan2(o.tx - o.x, o.tz - o.z) - o.yaw; o.yaw += clamp(Math.atan2(sin(e), cos(e)), -1, 1) * dt * (1 + o.sp * .5); o.x += sin(o.yaw) * o.sp * dt; o.z += cos(o.yaw) * o.sp * dt; } o.ph += o.sp * dt * (o.sp > 3 ? 1.7 : 2.6) / o.s;
      o.sol[0] = o.x; o.sol[1] = o.z; const k = min(1, o.sp), y = height(o.x, o.z), e = .8 * o.s, sl = Math.atan2(height(o.x - sin(o.yaw) * e, o.z - cos(o.yaw) * e) - height(o.x + sin(o.yaw) * e, o.z + cos(o.yaw) * e), 2 * e);
      Q.setFromEuler(E.set(sl + sin(o.ph * 2) * .025 * k, o.yaw, sin(o.ph) * .03 * k, 'YXZ')); M.compose(P0.set(o.x, y + abs(sin(o.ph)) * .05 * k * o.s, o.z), Q, S1.setScalar(o.s)); cBody.setMatrixAt(i, M);
      // الجمل يمشي برجلين من نفس الجهة مع بعض
      for (let j = 0; j < 4; j++) { const sx = j % 2 ? -1 : 1, fz = j < 2 ? 1 : -1; v1.set(sx * .24, 1.27, fz * .62).applyMatrix4(M); Q.setFromEuler(E.set(sin(o.ph + (j % 2 ? PI : 0) + (fz > 0 ? .35 : 0)) * (.2 + .05 * o.sp) * k, o.yaw, 0, 'YXZ')); cLeg.setMatrixAt(i * 4 + j, M2.compose(v1, Q, S1.setScalar(o.s))); }
    }); cBody.visible = cLeg.visible = near.length > 0 || !dt; cBody.instanceMatrix.needsUpdate = cLeg.instanceMatrix.needsUpdate = true;
  }
  const M2 = new T.Matrix4();

  // ---- المخيمات: بيت شعر، قعدة، نار، وسيارات واقفة
  const CAMPS = [{ n: 'مخيم الشباب', x: 120, z: 70, cars: [['salon', '#dad7ce'], ['jabal', '#7c2f22'], ['shas', '#d9cfb8']] }, { n: 'مخيم العرقوب', x: -230, z: 250, cars: [['retro', '#c8a45a'], ['fatk', '#dddbd5']] }, { n: 'مخيم الكشتة', x: 330, z: -300, cars: [['barr', '#4d5a4c'], ['daba', '#17191c']] }];
  function flat(x, z, r, R) { let b = null; for (let i = -R; i <= R; i += 6) for (let j = -R; j <= R; j += 6) { const X = x + i, Z = z + j, h = height(X, Z); if (abs(X - World.roadX(Z)) < 30) continue; let m = 0; for (let a = 0; a < 8; a++) m = max(m, abs(height(X + cos(a * .785) * r, Z + sin(a * .785) * r) - h)); m += hypot(i, j) * .006; if (!b || m < b[0]) b = [m, X, Z]; } return b; }
  function tent() {
    const l = [], X = i => -4.4 + i * 8.8 / 16, H = (x, z) => 2.15 - .85 * (abs(z) / 2.1) ** 1.25 - .17 * sin((x + 4.4) / 8.8 * 3 * PI) ** 2, face = (a, b, c, d, k) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); q.computeVertexNormals(); l.push(col(q, k)); }, zs = [-2.1, -1.75, -1.55, -1.1, -.9, 0, .9, 1.1, 1.55, 1.75, 2.1], ks = ['#1d1815', '#d8cdb8', '#1d1815', '#8d2a22', '#1d1815', '#1d1815', '#8d2a22', '#1d1815', '#d8cdb8', '#1d1815'];
    for (let i = 0; i < 16; i++) { const a = X(i), b = X(i + 1); for (let j = 0; j < 10; j++) face([a, H(a, zs[j]), zs[j]], [a, H(a, zs[j + 1]), zs[j + 1]], [b, H(b, zs[j + 1]), zs[j + 1]], [b, H(b, zs[j]), zs[j]], ks[j]); for (const [y0, y1, k] of [[-.3, .3, '#1d1815'], [.3, .55, '#8d2a22'], [.55, .75, '#d8cdb8'], [.75, 9, '#1d1815']]) face([b, min(y0, H(b, 2.1)), -2.15], [b, min(y1, H(b, 2.1)), -2.1], [a, min(y1, H(a, 2.1)), -2.1], [a, min(y0, H(a, 2.1)), -2.15], k); }
    for (const x of [-4.4, 4.4]) for (let j = 0; j < 10; j++) face([x, -.3, zs[j]], [x, H(x, zs[j]), zs[j]], [x, H(x, zs[j + 1]), zs[j + 1]], [x, -.3, zs[j + 1]], ks[9 - j]);
    for (const x of [-4.2, -1.45, 1.45, 4.2]) for (const z of [0, 2.05]) l.push(col(cyl(.04, .05, H(x, z) + .3, 6).translate(x, H(x, z) / 2 - .15, z), '#6b4a2c')); for (const x of [-4.4, 0, 4.4]) { const r = cyl(.012, .012, 2.3, 4).rotateX(-1.02).translate(x, .62, 3.0); l.push(col(r, '#cbbd9f')); } return l;
  }
  function man(c) { return [col(new T.CapsuleGeometry(.19, .3, 3, 9).scale(1.1, 1, .8).translate(0, .46, 0), c), col(new T.CapsuleGeometry(.12, .46, 3, 8).rotateZ(PI / 2).translate(0, .15, .24), c), col(ball(.1, 0, .88, .02, 1, 1.15, 1, 9), '#9a6a48'), col(ball(.125, 0, .91, -.02, 1, 1, 1, 10), '#f1efe8'), col(new T.ConeGeometry(.2, .3, 10, 1, true).translate(0, .78, -.05), '#f1efe8'), col(new T.TorusGeometry(.108, .014, 5, 12).rotateX(PI / 2).translate(0, .97, -.02), '#16130f')]; }
  function parked(k, c) {
    const m = Car3D.build(k, c, true), l = [], tint = new Map([[m.glassF.material, '#1a2126'], [m.head, '#c9cdd0'], [m.tail, '#8d1512']]); m.root.updateMatrixWorld(true);
    for (const o of m.ext.children) { if (!o.isMesh || !o.visible || o.geometry.type === 'PlaneGeometry') continue; l.push(col(o.geometry.clone().applyMatrix4(o.matrixWorld).translate(0, .87, 0), tint.get(o.material) || o.material.color)); }
    for (const w of m.wheels) l.push(col(cyl(.42, .42, .28, 18).rotateZ(PI / 2).translate(w.x, .42, w.z), '#1a1a1b'), col(cyl(.24, .24, .29, 12).rotateZ(PI / 2).translate(w.x, .42, w.z), '#8e8c88')); Car3D.drop(m.root); return l;
  }
  function initCamps() {
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: T.DoubleSide, envMapIntensity: .5 }), cm = new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .1 }), ft = World.tex(64, 128, (c, w, h) => { const k = c.createRadialGradient(32, 92, 4, 32, 80, 46); k.addColorStop(0, '#fff3b0'); k.addColorStop(.3, '#ffb02e'); k.addColorStop(.65, '#d8420c'); k.addColorStop(1, '#000'); c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.beginPath(); c.moveTo(32, 2); c.quadraticCurveTo(66, 74, 50, 112); c.quadraticCurveTo(32, 128, 14, 112); c.quadraticCurveTo(-2, 74, 32, 2); c.fillStyle = k; c.fill(); }), gt = World.tex(64, 64, c => { const k = c.createRadialGradient(32, 32, 1, 32, 32, 32); k.addColorStop(0, '#fff'); k.addColorStop(1, '#000'); c.fillStyle = k; c.fillRect(0, 0, 64, 64); });
    const fm = new T.MeshBasicMaterial({ map: ft, blending: T.AdditiveBlending, transparent: true, depthWrite: false, side: T.DoubleSide }), gm = new T.MeshBasicMaterial({ map: gt, color: 0xff8a30, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: .7 });
    for (const c of CAMPS) {
      const f = flat(c.x, c.z, 10, 48); c.x = f[1]; c.z = f[2]; c.y = height(c.x, c.z); const yw = Math.atan2(World.roadX(c.z) - c.x, 0) + .35, G = new T.Group(), L = [], K = []; G.position.set(c.x, c.y, c.z); G.rotation.y = yw;
      const at = (l, x, z, a, to, r) => { const wx = c.x + x * cos(yw) + z * sin(yw), wz = c.z - x * sin(yw) + z * cos(yw), y = height(wx, wz) - c.y; M.makeRotationY(a).setPosition(x, y, z); for (const q of l) to.push(q.applyMatrix4(M)); if (r) World.extra.push([wx, wz, r, 0, 0]); };
      at(tent(), 0, -5, 0, L); for (const x of [-3.6, -1.8, 0, 1.8, 3.6]) at([], x, -5.4, 0, L, 1.1);
      const rug = [col(box(5.2, .05, 2.6, 0, .03, 0), '#7d1c1c')]; for (const z of [-1.05, 1.05]) rug.push(col(box(5.1, .012, .14, 0, .062, z), '#e0cfa6')); for (let i = -4; i <= 4; i++) rug.push(col(box(.24, .012, .24, i * .56, .062, 0).rotateY(0), i % 2 ? '#1d2c4d' : '#d9b45a')); at(rug, 0, -1.6, 0, L);
      for (const [x, z, a] of [[-2.1, -2.3, .1], [0, -2.6, 0], [2.1, -2.3, -.1]]) at([col(box(1.3, .28, .3, 0, .18, -.34), '#8d2a22'), col(box(1.3, .1, .62, 0, .1, .02), '#3b2018')], x, z, a, L);
      at(man('#f1efe8'), -1.9, -2, .5, L); at(man('#e6e1d4'), .15, -2.35, 0, L); at(man('#cfd6dc'), 2.0, -1.95, -.55, L);
      const fire = []; for (let i = 0; i < 9; i++) fire.push(col(new T.IcosahedronGeometry(.15, 0).translate(cos(i * .698) * .62, .07, sin(i * .698) * .62), i % 2 ? '#6e6258' : '#564b43')); for (let i = 0; i < 4; i++) fire.push(col(cyl(.05, .06, .8, 6).rotateZ(1.25).rotateY(i * .8).translate(0, .12, 0), '#33241a')); at(fire, 0, 1.2, 0, L, .9);
      const pot = new T.LatheGeometry([[.0, 0], [.1, 0], [.11, .05], [.06, .15], [.055, .2], [.085, .25], [.02, .31], [.0, .36]].map(q => new T.Vector2(...q)), 12); at([col(pot, '#c9a24a'), col(cyl(.02, .03, .2, 5).rotateZ(-1.1).translate(.13, .2, 0), '#c9a24a'), col(cyl(.3, .3, .02, 16).translate(.35, .01, .1), '#b9babc')], 1.1, .55, .4, L);
      at([col(cyl(.03, .04, 2.6, 6).translate(0, 1.3, 0), '#55504a'), col(box(.22, .26, .22, 0, 2.6, 0), '#ffe9b8')], 3.4, .9, 0, L, .15); at([col(box(.9, .5, .5, 0, .28, 0), '#2d62a8'), col(box(.94, .1, .54, 0, .57, 0), '#e9ebec')], -3.4, .2, .5, L, .4);
      c.cars.forEach(([k, q], i) => { const x = [7.6, -7.8, 10.6][i], z = [-1.5, -.6, 2.2][i], a = [-.5, .6, -.75][i]; at(parked(k, q), x, z, a, K); for (const s of [1.25, -1.25]) at([], x + sin(a) * s, z + cos(a) * s, 0, K, .95); });
      const A = new T.Mesh(bake(L), mat), B = new T.Mesh(bake(K), cm); A.castShadow = B.castShadow = A.receiveShadow = true; G.add(A, B); const fy = height(c.x + 1.2 * sin(yw), c.z + 1.2 * cos(yw)) - c.y; c.fl = new T.Group(); c.fl.position.set(0, fy + .1, 1.2); for (const a of [0, PI / 2]) c.fl.add(new T.Mesh(new T.PlaneGeometry(.75, 1.15).translate(0, .5, 0).rotateY(a), fm)); c.gl = new T.Mesh(new T.PlaneGeometry(9, 9).rotateX(-PI / 2), gm); c.gl.position.set(0, fy + .12, 1.2); G.add(c.fl, c.gl); G.visible = false; g.scene.add(G); c.G = G; c.tag = g.mkTag(c.n, 'ok'); c.stay = 0;
      World.keepClear([[c.x - 14, c.z - 8], [c.x + 14, c.z - 8]]); World.keepClear([[c.x - 14, c.z + 6], [c.x + 14, c.z + 6]]);
    }
  }
  let clk = 0; function camps(dt) {
    const P = g.phys, S = g.S; clk += dt; for (const [i, c] of CAMPS.entries()) {
      const d = hypot(P.p.x - c.x, P.p.z - c.z); c.G.visible = d < 420; g.tag(c.tag, v1.set(c.x, c.y + 4.5, c.z), d < 600 && d > 16 && !Play.race && !learn && offer <= 0 && g.mode() === 'drive'); if (!c.G.visible) continue; const k = 1 + sin(clk * 11 + i) * .12 + sin(clk * 17) * .08; c.fl.scale.set(1.05 - (k - 1) * .6, k, 1.05 - (k - 1) * .6); c.fl.rotation.y = clk * .7; c.gl.visible = World.time === 'night' || World.time === 'dawn' || World.time === 'sunset'; c.gl.material.opacity = (World.time === 'night' ? .8 : .35) * (.85 + (k - 1));
      if (d < 15 && P.v.length() < 1 && !Play.race) { c.stay += dt; if (c.stay > 1 && !c.met) { c.met = 1; const t = today(); if (!S.camp || S.camp.d !== t) S.camp = { d: t, v: [] }; const first = !S.camp.v.includes(i), fx = g.fix(); if (first) { S.camp.v.push(i); g.pay(1500); } if (first || fx) g.say('حيّاك الله، تقهو', [first && 'ضيافة اليوم +1,500', fx && 'الشباب صلّحوا سيارتك'].filter(Boolean).join(' · '), 3600); } } else if (d > 30) { c.stay = 0; c.met = 0; }
    }
  }

  // ---- أول دقيقة: ٤ خطوات وبس
  let learn = null, crest = null; const mark = id => { for (const e of document.querySelectorAll('.hint')) if (e.id !== id) e.classList.remove('hint'); if (id) $(id).classList.add('hint'); };
  // طعس صغير وقريب من الشارع، طلعته سهلة
  function findCrest() { if (crest) return crest; const x0 = World.roadX(20), z0 = 20; let b = null; for (let x = 45; x < 190; x += 5) for (let z = -90; z < 130; z += 5) { const d = hypot(x - x0, z - z0), h = height(x, z); if (d < 60 || d > 150 || CAMPS.some(c => hypot(c.x - x, c.z - z) < 32)) continue; let top = true; for (let a = 0; a < 8 && top; a++) if (height(x + cos(a * .785) * 7, z + sin(a * .785) * 7) > h + .05) top = false; if (!top) continue; let gr = 0, p = height(x0, z0); for (let i = 1; i <= 24; i++) { const q = height(lerp(x0, x, i / 24), lerp(z0, z, i / 24)); gr = max(gr, abs(q - p) / (d / 24)); p = q; } const up = h - height(x0, z0), s = -abs(up - 7) - gr * 9 - d * .02; if (up > 2.5 && (!b || s > b[0])) b = [s, x, z]; } return crest = b ? [b[1], b[2]] : [110, 60]; }
  const STEPS = [
    { t: 'اضغط بترول وامش', s: 'لف السكان على اليمين واليسار', b: 'gas', ok: (P, l) => hypot(P.p.x - l.x, P.p.z - l.z) > 16 },
    { t: 'نزّل هوا التواير', s: 'اضغط الهوا واختر 18 أو 12، عشان ما تغرّز', b: 'bAir', ok: P => P.psiT <= 18 },
    { t: 'عشّق الدبل', s: 'اضغط الدبل، كل التواير تسحب', b: 'b4', ok: P => P.drive !== '2H' },
    { t: 'اصعد الطعس', s: 'امش صوب الضوء البرتقالي', ok: P => hypot(P.p.x - crest[0], P.p.z - crest[1]) < 9 },
  ];
  function goal(t, s, go) { $('goA').toggleAttribute('hidden', true); $('goal').hidden = !t; if (!t) { mark(); return; } $('goT').textContent = t; $('goS').textContent = s || ''; $('goG').hidden = !go; }
  function step(i) { const P = g.phys; learn.i = i; learn.x = P.p.x; learn.z = P.p.z; const s = STEPS[i]; goal(s.t, s.s); $('goN').textContent = `${i + 1}/${STEPS.length}`; mark(s.b); $('goA').toggleAttribute('hidden', i !== 3); if (i === 3) { findCrest(); beam.position.set(crest[0], height(...crest) + 30, crest[1]); beam.visible = true; } }
  function teach() { findCrest(); learn = { i: 0 }; step(0); }
  function endTeach(done) { learn = null; beam.visible = false; goal(); $('goN').textContent = ''; const first = !g.S.learn; g.S.learn = 1; if (done) { if (first) g.pay(3000); g.say('كفو! صرت راعي طعوس', first ? 'هديتك +3,000' : '', 3000); goal('جاهز لتحدي اليوم؟', 'درب واحد لكل اللاعبين، ويتغير كل يوم', 1); offer = 14; } else g.pay(0); }
  let offer = 0; const fresh = () => { const S = g.S; return !S.learn && !S.hintAir && !Object.keys(S.done).length && !Object.keys(S.rt).length && S.money === 25000; };
  function teachTick(dt) {
    if (offer > 0 && ((offer -= dt) <= 0 || Play.race)) { offer = 0; goal(); } const show = learn ? !Play.race && $('rec').hidden : offer > 0; if (learn && $('goal').hidden === show) { $('goal').hidden = !show; if (!show) mark(); else mark(STEPS[learn.i].b); } if (!learn || !show) return;
    if (learn.i === 1) { const o = !$('air').hidden; mark(o ? 'air' : 'bAir'); } if (STEPS[learn.i].ok(g.phys, learn)) { Snd.cash(); if (learn.i === 3) endTeach(true); else { let n = learn.i + 1; while (n < 3 && STEPS[n].ok(g.phys, learn)) n++; step(n); } } else if (learn.i === 3) { const d = hypot(g.phys.p.x - crest[0], g.phys.p.z - crest[1]); $('goS').textContent = `الضوء البرتقالي · ${round(d)}\u00a0م`; const a = Math.atan2(crest[0] - g.phys.p.x, crest[1] - g.phys.p.z) - Math.atan2(g.fwd.x, g.fwd.z); $('goA').style.transform = `rotate(${-a}rad)`; beam.material.opacity = clamp(d / 200, .1, .28); }
  }

  // ---- تحدي اليوم: نفس الدرب لكل اللاعبين، بتوقيت الكويت
  const DAY = 864e5, today = () => floor((Date.now() + 3 * 36e5) / DAY), NAMES = ['درب القمم', 'لفة الغروب', 'خط الذيب', 'طعوس الهيل', 'درب القوافل', 'نفود الشمال', 'عرق السدر', 'درب المقناص']; let made = null;
  function make(day) {
    const r = rng(day * 7919 + 13), ok = (x, z) => abs(x) < 950 && abs(z) < 950 && World.rocky(x, z) < .05 && hypot(x + 62, z) > 90 && abs(x - World.roadX(z)) > 24 && !CAMPS.some(c => hypot(c.x - x, c.z - z) < 40) && !HERD.some(c => hypot(c[0] - x, c[1] - z) < 45);
    const grade = (a, b) => { const d = hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 6); let p = height(...a), m = 0; for (let i = 1; i <= n; i++) { const X = lerp(a[0], b[0], i / n), Z = lerp(a[1], b[1], i / n), h = height(X, Z); m = max(m, abs(h - p) / (d / n)); if (CAMPS.some(c => hypot(c.x - X, c.z - Z) < 24) || World.rocky(X, Z) > .05) m = 9; p = h; } return m; };
    let path = []; for (let tries = 0; tries < 60 && path.length < 9; tries++) {
      const a = r() * 7, d = 140 + r() * 480; let hd = r() * 7; path = [[cos(a) * d, sin(a) * d]]; if (!ok(...path[0])) { path = []; continue; }
      while (path.length < 9) { const o = path[path.length - 1]; let b = null; for (let i = 0; i < 16; i++) { const h = hd + (r() - .5) * 2, l = 75 + r() * 45, q = [round(o[0] + sin(h) * l), round(o[1] + cos(h) * l)]; if (!ok(...q) || path.some(p => hypot(p[0] - q[0], p[1] - q[1]) < 55)) continue; const m = grade(o, q); if (m > .5) continue; let av = 0; for (let k = 0; k < 4; k++) av += height(q[0] + cos(k * 1.57) * 22, q[1] + sin(k * 1.57) * 22) / 4; const s = height(...q) - av - m * 4; if (!b || s > b[0]) b = [s, q, h]; } if (!b) { path = []; break; } path.push(b[1]); hd = b[2]; }
    }
    if (path.length < 9) path = Play.TRACKS.sand.path; let len = 0; for (let i = 1; i < path.length; i++) len += hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    const T3 = [len / 17 + 2, len / 13 + 3, len / 9 + 6].map(v => Math.ceil(v)), sky = ['asr', 'day', 'sunset', 'dawn', 'night', 'asr', 'sunset'][floor(r() * 7)]; World.keepClear(path); return { ar: NAMES[day % NAMES.length], note: `${path.length - 1} نقاط · ${World.TIMES[sky].ar}`, pay: 13000, r: 14, v: 22, path, T3, sky, day, len };
  }
  function daily() { const d = today(); if (!made || made.day !== d) { if (Play.race && Play.race.t === 'daily' && !Play.race.done) return made; made = make(d); Play.TRACKS.daily = made; } return made; }
  const mine = () => { const s = g.S.dy; return s && s.day === today() ? s : null; }, starsOf = s => made.T3.filter(v => s <= v).length, star = n => '★'.repeat(n) + '☆'.repeat(3 - n), streak = () => { const s = g.S.dy; return s && s.day >= today() - 1 ? s.n : 0; };
  function play() { daily(); goal(); offer = 0; if (learn) { learn = null; beam.visible = false; g.S.learn = 1; } g.menu(false); g.go(() => Play.begin('daily', false)); }
  // النتيجة: جايزة أول مرة باليوم، وزيادة لكل نجمة يديدة، وزيادة إذا كل يوم تلعب
  function done(el) { const S = g.S, d = made.day, was = S.dy && S.dy.day === d ? S.dy : null, st = starsOf(el), n = was ? was.n : S.dy && S.dy.day === d - 1 ? S.dy.n + 1 : 1; let p = max(0, st - (was ? was.st : 0)) * 3000; if (!was) p += 4000 + min(n - 1, 6) * 1000; S.dy = { day: d, st: max(st, was ? was.st : 0), s: round(min(el, was ? was.s : 1e9) * 100) / 100, n }; return { prize: p, st, n, rec: !was || el < was.s }; }
  const left = () => { const m = Math.ceil((DAY - (Date.now() + 3 * 36e5) % DAY) / 6e4); return m >= 60 ? `${floor(m / 60)} س ${m % 60} د` : `${m} د`; };
  const html = () => { const t = daily(), s = mine(), k = streak(); return `<button class="it main" data-life="daily"><span>تحدي اليوم: ${t.ar}<small>${s ? `<b class="n">${star(s.st)}</b> أفضل وقت <b class="n">${Play.time(s.s)}</b>` : t.note}${k > 1 ? ` · ${k} أيام ورا بعض` : ''} · يتغير بعد <span style="white-space:nowrap">${left()}</span></small></span><span class="n">${g.fmt(t.pay)}</span></button>`; };
  function click(d) { if (d.life === 'daily') play(); else if (d.life === 'learn') { g.menu(false); g.go(() => { g.road(); g.phys.psi = g.phys.psiT = 35; g.phys.drive = '2H'; g.ui(); teach(); }); } else return false; return true; }
  async function share(r) { const text = `طعوس · تحدي اليوم\nوقتي ${Play.time(r.mine)} ${star(r.day.st)}\nتقدر تكسره؟`, url = location.origin + location.pathname; try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(text + '\n' + url); $('resS').textContent = 'انتسخ، ألصقه لربعك'; } } catch { } }

  function init(o) {
    g = o; beam = new T.Mesh(new T.CylinderGeometry(1.3, 1.3, 60, 10, 1, true), new T.MeshBasicMaterial({ color: 0xffa02e, transparent: true, opacity: .25, depthWrite: false, side: T.DoubleSide, fog: false })); beam.visible = false; g.scene.add(beam); initCamps(); initCamels(); daily();
    $('goX').onclick = () => { if (learn) endTeach(false); else { offer = 0; goal(); } }; $('goG').onclick = play; $('tDay').onclick = () => { Snd.start(); play(); }; $('resS').onclick = () => { const r = Play.race; if (r && r.day) share(r); }; title();
  }
  function title() { const s = mine(); $('tDay').textContent = s ? `تحدي اليوم ${star(s.st)}` : 'تحدي اليوم'; }
  function tick(dt) { camps(dt); place(dt); if (g.mode() === 'drive') teachTick(dt); }
  return { init, tick, html, click, done, star, title, play, teach, make, daily, today, CAMPS, camels, get learning() { return learn; }, get crest() { return findCrest(); }, first() { if (fresh()) teach(); }, off() { if (learn) { learn = null; beam.visible = false; goal(); } } };
})();
