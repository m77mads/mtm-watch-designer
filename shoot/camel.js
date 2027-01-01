// رسم الهجن والمضمار والمراح. الأرض عند y=0 والجمل طوله تقريبًا ١٠٠ وحدة ويناظر يمين.
(function (root) {
  const TAU = Math.PI * 2;
  function leg(g, x, y, a, b, l1, l2, w, col, sock) {
    const kx = x + Math.sin(a) * l1, ky = y + Math.cos(a) * l1, fx = kx + Math.sin(a + b) * l2, fy = Math.min(-1.5, ky + Math.cos(a + b) * l2);
    const nx = Math.cos(a), ny = -Math.sin(a);
    g.fillStyle = col; g.beginPath();
    g.moveTo(x - nx * w, y - ny * w); g.quadraticCurveTo(x - nx * w * .8 + (kx - x) * .5, y + (ky - y) * .5, kx - 3.1, ky); g.lineTo(fx - 2, fy); g.lineTo(fx + 2, fy); g.lineTo(kx + 3.1, ky);
    g.quadraticCurveTo(x + nx * w + (kx - x) * .4, y + (ky - y) * .5, x + nx * w, y + ny * w); g.fill();
    g.beginPath(); g.ellipse(kx, ky, 3.7, 4.2, 0, 0, TAU); g.fill();
    if (sock) { g.strokeStyle = '#fff6e6'; g.lineWidth = 4.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(fx + (kx - fx) * .38, fy + (ky - fy) * .38); g.lineTo(fx, fy); g.stroke(); }
    g.fillStyle = sock ? '#e8d6bb' : col; g.beginPath(); g.ellipse(fx + 1.8, fy + .2, 4.8, 2.1, 0, 0, TAU); g.fill();
  }
  // o: {coat, traits, phase, gait:0 واقف ..1 يركض, baby, jockey, bib, whip, blanket, t}
  function camel(g, o) {
    const C = L.COATS[o.coat], has = t => o.traits && o.traits.includes(t), run = o.gait || 0, p = o.phase || 0, t = o.t || 0;
    const sw = run ? .28 + run * .42 : 0, bend = .25 + run * .95;
    const bob = run ? Math.sin(p * 2) * 2.4 * run : Math.sin(t * 1.3) * .5, nod = run ? Math.sin(p * 2 + .8) * 3.2 * run : Math.sin(t * .8) * 1.3;
    g.save(); if (o.baby) g.scale(.56, .56);
    const L1 = o.baby ? 1.1 : 1; g.scale(1, L1 > 1 ? 1.04 : 1);
    const H = off => [Math.sin(p + off) * sw, Math.max(0, Math.cos(p + off)) * bend * (run ? 1 : 0)];
    const hind = (off, dx, col) => { const [a, b] = H(off); leg(g, -25 + dx, -47 + bob, a - .1, -b + .14, 24, 23.5, 8.6, col, has('socks')); };
    const fore = (off, dx, col) => { const [a, b] = H(off); leg(g, 21 + dx, -46 + bob, a + .03, -b - .03, 22.5, 23.5, 6.2, col, has('socks')); };
    hind(2.2, 7, C.dark); fore(.9, 6, C.dark);
    g.translate(0, bob);
    // الذيل
    g.strokeStyle = C.dark; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-37, -62); g.quadraticCurveTo(-45 - run * 5, -56, -42 - run * 9, -42 - run * 7 + nod); g.stroke();
    g.fillStyle = C.dark; g.beginPath(); g.ellipse(-42 - run * 9, -40 - run * 7 + nod, 2.2, 4.4, run * .8, 0, TAU); g.fill();
    const up = has('hump') ? -9 : 0, nk = has('neck') ? 8 : 0, hx = run * 9 + nk * .4, hy = nod + run * 15 - nk;
    const P = new Path2D();
    P.moveTo(-38, -60); P.bezierCurveTo(-35, -71, -25, -71, -18, -77 + up * .4); P.bezierCurveTo(-12, -93 + up, 0, -94 + up, 6, -78 + up * .4);
    P.bezierCurveTo(12, -71, 20, -71, 27, -67); P.bezierCurveTo(35, -61, 41, -58, 46, -66 + hy * .3); P.bezierCurveTo(52 + hx * .6, -76 + hy * .7, 51 + hx, -88 + hy, 54 + hx, -98 + hy);
    P.bezierCurveTo(56 + hx, -105 + hy, 64 + hx, -105 + hy, 69 + hx, -101 + hy); P.bezierCurveTo(74 + hx, -98 + hy, 80 + hx, -97 + hy, 82 + hx, -93 + hy);
    P.bezierCurveTo(84 + hx, -88 + hy, 80 + hx, -85 + hy, 75 + hx, -86 + hy); P.bezierCurveTo(69 + hx, -87 + hy, 65 + hx, -89 + hy, 62 + hx, -86 + hy);
    P.bezierCurveTo(61 + hx * .8, -72 + hy * .7, 57 + hx * .4, -52 + hy * .3, 45, -45); P.bezierCurveTo(37, -40, 32, -38, 25, -37); P.bezierCurveTo(10, -36, -6, -38, -18, -43); P.bezierCurveTo(-28, -42, -38, -48, -38, -60);
    P.closePath(); g.fillStyle = C.base; g.fill(P);
    g.save(); g.clip(P);
    g.fillStyle = C.dark; g.globalAlpha = .5; g.beginPath(); g.moveTo(-42, -52); g.bezierCurveTo(-20, -46, 10, -50, 30, -50); g.bezierCurveTo(46, -50, 54, -62, 58 + hx, -88 + hy); g.lineTo(70, -30); g.lineTo(-42, -30); g.fill();
    g.fillStyle = C.light; g.globalAlpha = .75; g.beginPath(); g.ellipse(-7, -87 + up, 10, 6.5, -.15, 0, TAU); g.fill(); g.globalAlpha = .5; g.beginPath(); g.ellipse(-30, -65, 10, 3.6, -.5, 0, TAU); g.ellipse(64 + hx, -101 + hy, 9, 2.4, .3, 0, TAU); g.fill();
    g.restore();
    // الوجه
    g.fillStyle = C.dark; g.beginPath(); g.ellipse(54 + hx, -103 + hy, 2.4, 4.6, -.6, 0, TAU); g.fill();
    if (has('blaze')) { g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(68.5 + hx, -99.5 + hy, 5, 1.9, .42, 0, TAU); g.fill(); }
    g.fillStyle = '#1b0d0c'; g.beginPath(); g.ellipse(65.5 + hx, -97 + hy, 2, 2.2, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(66.2 + hx, -97.9 + hy, .7, 0, TAU); g.fill();
    g.strokeStyle = '#1b0d0c'; g.lineWidth = .9; g.beginPath(); g.moveTo(63 + hx, -99.3 + hy); g.lineTo(68 + hx, -99.6 + hy); g.moveTo(74 + hx, -89.5 + hy); g.quadraticCurveTo(78 + hx, -88 + hy, 81 + hx, -90 + hy); g.stroke();
    g.beginPath(); g.ellipse(80 + hx, -93.4 + hy, 1.1, .7, .6, 0, TAU); g.fill();
    if (o.blanket !== 0 && !o.baby) {
      // جاعد سدو ورسن
      const col = o.bib || '#a3152b'; g.save(); g.clip(P); g.fillStyle = col; g.fillRect(-20, -96 + up, 27, 46 - up); g.fillStyle = '#fff3dd'; g.fillRect(-20, -58, 27, 1.8); g.fillRect(-20, -66, 27, 1.2);
      g.fillStyle = '#21110f'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-20 + i * 5.4, -59.5); g.lineTo(-17.3 + i * 5.4, -64.5); g.lineTo(-14.6 + i * 5.4, -59.5); g.fill(); } g.restore();
      g.strokeStyle = col; g.lineWidth = 1.5; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(-18.5 + i * 4.8, -50); g.lineTo(-19 + i * 4.8 - run * 2, -45.5); g.stroke(); }
      g.beginPath(); g.moveTo(72 + hx, -99 + hy); g.lineTo(71 + hx, -87 + hy); g.moveTo(59 + hx, -103 + hy); g.lineTo(62 + hx, -87 + hy); g.moveTo(71 + hx, -93 + hy); g.lineTo(60 + hx, -95 + hy); g.stroke();
      g.lineWidth = 1; g.beginPath(); g.moveTo(71 + hx, -89 + hy); g.quadraticCurveTo(46, -62, 4, -88 + up); g.stroke();
      if (o.jockey) { // الراكب الآلي
        const y = -90 + up; g.fillStyle = '#232a33'; g.beginPath(); g.roundRect(-13, y - 5, 16, 8, 2); g.fill(); g.fillStyle = col; g.beginPath(); g.roundRect(-11, y - 18, 12, 15, 4); g.fill();
        g.fillStyle = '#fff3dd'; g.beginPath(); g.arc(-4, y - 22, 5.4, 0, TAU); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(-4, y - 23, 5.6, Math.PI, 0); g.fill(); g.fillStyle = '#232a33'; g.fillRect(-1, y - 23, 4, 3);
        g.strokeStyle = '#232a33'; g.lineWidth = 1.6; const a = o.whip ? -.2 : -1.9; g.beginPath(); g.moveTo(-8, y - 12); g.lineTo(-8 - Math.cos(a) * 24, y - 12 - Math.sin(-a) * 20 * (o.whip ? -1 : 1)); g.stroke();
      }
    }
    g.translate(0, -bob);
    hind(0, 0, C.base); fore(-1.3, 0, C.base);
    g.restore();
  }
  // كثيب من منحنيات ثابتة الشكل لأي إزاحة
  function dunes(g, W, y, H, off, size, col, lit) {
    const f = x => Math.sin(x / size) * .5 + Math.sin(x / size * .43 + 1.7) * .5;
    g.fillStyle = col; g.beginPath(); g.moveTo(0, y + H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, y - (f(x + off) + 1) * H * .5); g.lineTo(W, y + H); g.fill();
    if (!lit) return; g.fillStyle = lit; for (let k = Math.floor((off - size * 3) / (size * TAU)); k < (off + W) / (size * TAU) + 1; k++) { const c = (k * TAU + 1.57) * size; g.beginPath(); for (let i = 0; i <= 12; i++) { const x = c + size * 1.5 * i / 12; g.lineTo(x - off, y - (f(x) + 1) * H * .5); } g.quadraticCurveTo(c + size * .5 - off, y - H * .1, c - off, y - (f(c) + 1) * H * .5); g.fill(); }
  }
  function sky(g, W, H, hor) {
    const s = g.createLinearGradient(0, 0, 0, hor); s.addColorStop(0, '#1f6f8b'); s.addColorStop(.55, '#8cc0b4'); s.addColorStop(1, '#ffd79a'); g.fillStyle = s; g.fillRect(0, 0, W, hor + 2);
    g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(W * .78, hor * .52, Math.min(W, H) * .062, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; for (const [x, y, w] of [[.12, .3, .2], [.2, .34, .13], [.5, .18, .16], [.57, .215, .1]]) { g.beginPath(); g.roundRect(W * x, hor * y, W * w, Math.max(3, hor * .02), 9); g.fill(); }
  }
  const shadow = (g, x, y, w) => { g.fillStyle = 'rgba(92,38,20,.28)'; g.beginPath(); g.ellipse(x, y, w, w * .13, 0, 0, TAU); g.fill(); };
  function tent(g, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = '#6b3a22'; g.lineWidth = 1; for (const a of [-1, 1]) { g.beginPath(); g.moveTo(a * 62, -30); g.lineTo(a * 88, 0); g.stroke(); }
    g.fillStyle = '#54212a'; g.fillRect(-62, -34, 124, 34); g.fillStyle = '#1d1113'; g.beginPath(); g.moveTo(-72, -28); g.quadraticCurveTo(-45, -38, -36, -54); g.quadraticCurveTo(-18, -44, 0, -60); g.quadraticCurveTo(18, -44, 36, -54); g.quadraticCurveTo(45, -38, 72, -28); g.closePath(); g.fill();
    g.fillStyle = '#b3182f'; g.fillRect(-62, -20, 124, 8); g.fillStyle = '#fff3dd'; for (let i = 0; i < 15; i++) { g.beginPath(); g.moveTo(-61 + i * 8.3, -13); g.lineTo(-57 + i * 8.3, -19); g.lineTo(-53 + i * 8.3, -13); g.fill(); }
    g.fillStyle = '#ffb52e'; g.beginPath(); g.moveTo(-12, 0); g.lineTo(-9, -28); g.lineTo(9, -28); g.lineTo(12, 0); g.fill(); g.restore();
  }
  function palm(g, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = '#6a3d25'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(5, -45, 0, -88); g.stroke();
    for (let i = 0; i < 9; i++) { const a = -2.95 + i * .35, ex = Math.cos(a) * 42, ey = -88 + Math.sin(a) * 22 + 18; g.fillStyle = i % 2 ? '#2f6b45' : '#23543a'; g.beginPath(); g.moveTo(0, -88); g.quadraticCurveTo(ex * .55, ey - 30, ex, ey); g.quadraticCurveTo(ex * .5, ey - 16, 0, -88); g.fill(); } g.restore();
  }
  function car(g, x, y, s, t) {
    g.save(); g.translate(x, y); g.scale(s, s); shadow(g, 0, 1, 44); g.fillStyle = '#f5f1e8'; g.beginPath(); g.moveTo(-40, -8); g.lineTo(-40, -26); g.quadraticCurveTo(-38, -42, -31, -43); g.lineTo(6, -43); g.lineTo(17, -27); g.lineTo(38, -23); g.quadraticCurveTo(42, -20, 42, -8); g.closePath(); g.fill();
    g.fillStyle = '#2c4450'; g.beginPath(); g.moveTo(-34, -27); g.lineTo(-30, -39); g.lineTo(-13, -39); g.lineTo(-13, -27); g.moveTo(-10, -27); g.lineTo(-10, -39); g.lineTo(4, -39); g.lineTo(12, -27); g.fill(); g.fillStyle = '#c9bfae'; g.fillRect(-40, -13, 82, 4);
    for (const w of [-25, 26]) { g.fillStyle = '#241a19'; g.beginPath(); g.arc(w, -7, 8.5, 0, TAU); g.fill(); g.strokeStyle = '#b9b0a4'; g.lineWidth = 2; g.beginPath(); g.arc(w, -7, 4, t, t + 4.6); g.stroke(); } g.restore();
  }
  root.Art = { camel, dunes, sky, shadow, tent, palm, car };
})(this);
