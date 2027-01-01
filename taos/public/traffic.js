// سيارات الشارع: تمشي بمسارها، توقف إذا سديت الطريق وتدق هرن
'use strict';
const Traffic = (() => {
  const { hypot, abs, max, min, atan2 } = Math, V3 = THREE.Vector3, cars = []; let n = 0, fwd = new V3();
  let scene; const LANE = 1.9, M4 = new THREE.Matrix4(), X = new V3(), Y = new V3(), Z = new V3(), nm = new V3();
  function init(sc) { scene = sc;
    [['#8a8f96', 1, 'i4'], ['#f0efea', -1, 'i4'], ['ghamr', 1, 'i4d']].forEach(([c, dir, snd], i) => { const low = c[0] === '#', make = () => low ? Car3D.sedan(c) : Car3D.build(c, '#e9e7df', true), m = make(); scene.add(m.root); m.root.visible = false; cars.push({ m, make, b: null, low, dir, snd, top: 21 + i * 3, s: 20, ox: 0, halt: 0, z: dir * (120 + i * 130), wait: 0, rot: 0, p: new V3(), v: new V3(), w: new V3(), q: m.root.quaternion, rpm: 2200 }); });
  }
  function tick(dt, P, on, lit, others) {
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i]; if (c.b && on) { wrecked(c, dt, P, lit); continue; } if (c.b) reset(c, P); const show = on && i < n && abs(P.p.x - World.roadX(P.p.z)) < 420; c.m.root.visible = show; c.on = show; if (!show) continue;
      if (abs(c.z - P.p.z) > 430) { c.z = P.p.z + (Math.random() < .5 ? -1 : 1) * (330 + Math.random() * 80); c.s = c.top; }
      const x0 = World.roadX(c.z), dx = (World.roadX(c.z + 1) - World.roadX(c.z - 1)) / 2; let want = c.top, x = 0; if (c.halt > 0) { c.halt -= dt; want = 0; } else if (c.s > 1) c.ox *= 1 - min(1, dt * .7); x = x0 - LANE * c.dir + c.ox;
      for (const o of others) { const a = (o.p.z - c.z) * c.dir; if (a > 0 && a < 38 && abs(o.p.x - World.roadX(o.p.z) + LANE * c.dir) < 2.2) want = min(want, max(0, (a - 8) * .7)); } for (const o of cars) if (o !== c && o.on && (o.b ? abs(o.p.x - World.roadX(o.p.z) + LANE * c.dir) < 2.4 : o.dir === c.dir)) { const a = (o.z - c.z) * c.dir; if (a > 0 && a < 30) want = min(want, max(0, (a - 9) * .8)); }
      c.brake = want < c.s - 1; c.s += max((c.halt > 0 ? -14 : -9) * dt, min(3 * dt, want - c.s)); if (c.s < .4) { c.wait += dt; if (c.wait > 2.5) { c.wait = -5; const d = hypot(x - P.p.x, c.z - P.p.z); if (d < 70) Snd.horn(.6 / (1 + d / 12)); } } else c.wait = max(0, c.wait - dt);
      c.z += c.s * c.dir * dt; const y = World.height(x, c.z), y2 = World.height(x + dx * 2 * c.dir, c.z + 2 * c.dir); Z.set(dx * c.dir, (y2 - y) / 2, c.dir).normalize(); Y.copy(World.normal(x, c.z, nm)); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X); c.q.setFromRotationMatrix(M4.makeBasis(X, Y, Z));
      c.v.copy(Z).multiplyScalar(c.s); c.m.root.position.set(x, y + (c.low ? 0 : Car3D.CG), c.z); c.p.set(x, y + Car3D.CG, c.z); c.rpm = 1100 + c.s % 9 * 190 + c.s * 30; c.rot += c.s / (c.low ? .32 : .42) * dt;
      c.m.wheels.forEach(w => { if (c.low) w.rotation.x = c.rot; else { w.piv.position.set(w.x, -.45, w.z); w.sp.rotation.x = c.rot; } }); c.m.head.emissiveIntensity = lit ? 3 : .1; c.m.tail.emissiveIntensity = c.brake ? 2.4 : lit ? .8 : .15;
    }
  }
  // بعد صدمة قوية تصير جسم حر: تطير وتتقلب، ولما نبعد عنها ترجع سيارة سليمة بعيد
  const ROLL = { gas: 0, brake: .12, hand: 0, steer: 0 }, CGV = new V3();
  function wreck(c) {
    const s = c.low ? SED : c.m.spec, b = c.b = new Car3D.Phys(s, { hp: 100, grip: .9, spring: 1, turbo: false }); b.p.copy(c.p); b.q.copy(c.q); b.v.copy(c.v); b.w.copy(c.w); b.drive = '2H'; b.on = false; b.sink = 0; for (const w of b.wh) w.om = c.s / Car3D.R; c.wt = 0; c.acc = 0;
  }
  function wrecked(c, dt, P, lit) {
    const b = c.b; c.wt += dt; c.acc = min(c.acc + dt, .1); while (c.acc >= 1 / 120) { c.acc -= 1 / 120; b.step(1 / 120, ROLL); } const d = hypot(b.p.x - P.p.x, b.p.z - P.p.z);
    if (c.wt > 12 && (d > 130 || c.wt > 60) || d > 420) { reset(c, P); return; }
    c.p.copy(b.p); c.v.copy(b.v); c.q.copy(b.q); c.s = 0; c.rpm = 0; c.z = b.p.z; c.m.root.position.copy(b.p); if (c.low) c.m.root.position.add(CGV.set(0, -Car3D.CG, 0).applyQuaternion(b.q));
    c.m.wheels.forEach((w, i) => { const q = b.wh[i]; if (c.low) w.rotation.x = q.rot; else { w.piv.position.set(w.x, -.11 - (q.c ? q.len : .5), w.z); w.sp.rotation.x = q.rot; } }); c.m.head.emissiveIntensity = lit ? 1.5 : .1; c.m.tail.emissiveIntensity = clk() % 1 < .5 ? 2.2 : .15;
  }
  const clk = () => performance.now() / 1000, SED = { L: 2.38, W: 1.82, m: 1450, zf: 1.44, zr: -1.42, wsT: .3, rT: -1.1, roof: 1.45 };
  function reset(c, P) { c.b = null; c.w.set(0, 0, 0); c.ox = c.halt = 0; c.z = P.p.z + c.dir * -380; c.s = c.top; if (c.m.dents) heal(c); }
  function heal(c) { const r = c.m.root; scene.remove(r); Car3D.drop(r); c.m = c.make(); c.q = c.m.root.quaternion; scene.add(c.m.root); }
  // صدمة خفيفة: السيارة تفقد سرعتها، تنزاح، وتوقف شوي
  function bump(c, dx, dv) { if (!dx && dv < .2) return; c.ox = max(-3, min(3, c.ox + dx)); if (dv > .2) { c.s = max(0, c.s - dv * 1.5); c.halt = 3; } }
  return { init, tick, bump, wreck, cars, set n(v) { n = v; } };
})();
