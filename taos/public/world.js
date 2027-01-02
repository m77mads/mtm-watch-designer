// العالم: التضاريس، الشارع، السما، الشجر، آثار التواير، الغبار
'use strict';
const World = (() => {
  const { sin, cos, abs, sqrt, exp, floor, min, max, hypot, PI } = Math;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // ---- ضجيج سمبلكس ثنائي
  const P = new Uint8Array(512); { const r = rng(7719), a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
  const GX = [1, -1, 1, -1, 1, -1, 0, 0], GY = [1, 1, -1, -1, 0, 0, 1, -1];
  function noise(x, y) {
    const s = (x + y) * 0.3660254, i = floor(x + s), j = floor(y + s), t = (i + j) * 0.21132487;
    const x0 = x - i + t, y0 = y - j + t, a = x0 > y0 ? 1 : 0, b = 1 - a;
    const x1 = x0 - a + 0.21132487, y1 = y0 - b + 0.21132487, x2 = x0 - 0.57735027, y2 = y0 - 0.57735027;
    const ii = i & 255, jj = j & 255; let n = 0, q, g;
    q = 0.5 - x0 * x0 - y0 * y0; if (q > 0) { g = P[ii + P[jj]] & 7; q *= q; n += q * q * (GX[g] * x0 + GY[g] * y0); }
    q = 0.5 - x1 * x1 - y1 * y1; if (q > 0) { g = P[ii + a + P[jj + b]] & 7; q *= q; n += q * q * (GX[g] * x1 + GY[g] * y1); }
    q = 0.5 - x2 * x2 - y2 * y2; if (q > 0) { g = P[ii + 1 + P[jj + 1]] & 7; q *= q; n += q * q * (GX[g] * x2 + GY[g] * y2); }
    return 70 * n;
  }

  // ---- الطعوس المعروفة، من ملف الخريطة
  const M = MAPS.M, W = M.W === undefined ? -1e9 : M.W, env = { mud: 1, deep: 1, ice: 1, ...M.env };
  const GE = M.geo ? MAPS.read(GEO) : null, PEAKS = M.peaks;
  // الجبل: طريق محفور يلف عليه لين القمة، وبين اللفات صخر
  const MT = { ...PEAKS[5], N: 2, T: 28 }, trail = { h: 0, t: 0, k: 0 };
  const arc = u => MT.R * u - (MT.R - MT.T) * u * u / (2 * MT.N), up = u => MT.H * (.45 * u / MT.N + .55 * arc(u) / arc(MT.N));   // ارتفاع الطريق عند اللفة u
  function mount(x, z) {
    if (GE) return null;
    const dx = x - MT.x, dz = z - MT.z, d0 = hypot(dx, dz), d = max(d0, MT.T); trail.k = 0; if (d > MT.R * 1.22) return null; trail.k = 1 - sstep(MT.R * .98, MT.R * 1.15, d);
    const f = (Math.atan2(dz, dx) + PI) / (2 * PI), u0 = (MT.R - d) / (MT.R - MT.T) * MT.N, u = clamp(f + Math.round(u0 - f), 0, MT.N), off = abs(d - (MT.R - (MT.R - MT.T) * u / MT.N)), t = 1 - sstep(5, 11.5, off);
    const n = 1 - abs(noise(x / 34, z / 34)), n2 = noise(x / 9, z / 9), edge = sstep(MT.T, MT.T + 14, d); trail.h = lerp(max(0, up(u0)) + ((n * n - .35) * 9 + n2 * 1.3) * edge * trail.k, up(u) + n2 * .12, t); trail.t = t * (u0 > -.15 ? 1 : 0); if (d0 < MT.T) { trail.h = lerp(MT.H, trail.h, sstep(MT.T - 16, MT.T, d0)); trail.t = 1; } return trail;
  }
  const mtPoint = u => { if (GE) { const t = M.paths.trail, a = t[0], b = t[1]; return [lerp(a[0], b[0], u + .02), lerp(a[1], b[1], u + .02)]; } const r = MT.R - (MT.R - MT.T) * u / MT.N, a = u * 2 * PI - PI; return [MT.x + cos(a) * r, MT.z + sin(a) * r]; };
  const SHOP = { x: -62, z: 0, x0: -76, x1: -48, z0: -10, z1: 10, h: 7 };
  const roadX = z => 42 * sin(z / 480) + 18 * sin(z / 190 + 0) ;
  // أرض حقيقية: شبكة كل 30 متر، ننعمها بينها، وتنعكس عند الحدود فما لها نهاية
  function geo(x, z) {
    const { n, s, h } = GE, p = 2 * n - 2, u = x / s + n / 2, v = z / s + n / 2, i = Math.round(u), j = Math.round(v), f = u - i, g = v - j, w = [.5 * (.5 - f) ** 2, .75 - f * f, .5 * (.5 + f) ** 2], q = [.5 * (.5 - g) ** 2, .75 - g * g, .5 * (.5 + g) ** 2]; let r = 0;
    for (let b = 0; b < 3; b++) { let J = abs(j + b - 1) % p; if (J >= n) J = p - J; J *= n; for (let a = 0; a < 3; a++) { let I = abs(i + a - 1) % p; if (I >= n) I = p - I; r += h[J + I] * w[a] * q[b]; } } return r;
  }
  // موجب على القمم، وسالب في الحفر
  const top = (x, z) => geo(x, z) * 4 - geo(x + 45, z) - geo(x - 45, z) - geo(x, z + 45) - geo(x, z - 45);
  // الشارع يمشي مع الأرض بنعومة
  const RH = new Map(), roadK = k => { let v = RH.get(k); if (v === undefined) { let a = 0, b = 0; for (let j = -8; j <= 8; j++) { const w = exp(-j * j / 18), z = (k + j) * 40; a += w * geo(roadX(z), z); b += w; } RH.set(k, v = a / b); } return v; }, road0 = z => { const u = z / 40, k = Math.round(u), f = u - k; return roadK(k - 1) * .5 * (.5 - f) ** 2 + roadK(k) * (.75 - f * f) + roadK(k + 1) * .5 * (.5 + f) ** 2; }, R0H = GE ? road0(0) : 0;
  const roadH = GE ? z => road0(z) - R0H : M.rh === undefined ? z => 2.5 * sin(z / 330) : () => M.rh;

  function land(x, z) {
    let g = 0, add = 0; for (const p of PEAKS) { if (p.rock) continue; const d2 = ((x - p.x) ** 2 + (z - p.z) ** 2) / (p.R * p.R); if (d2 < 9) { const e = exp(-d2); add += e * p.H; if (e > g) g = e; } }
    let h = M.land(x, z, noise); const B = M.basin, V = M.valley, k = 1 - sstep(.02, .3, g);
    if (B && k > 0) { const t = sstep(B[3], B[4], noise(x / B[0] + B[1], z / B[0] + B[2]) + noise(x / 17, z / 17) * .035) * k; if (t > 0) h = lerp(h, B[5], t); }
    if (V && k > 0) { const v = sstep(0, V[3], abs(noise(x / V[0] + V[1], z / V[0] + V[2]))); h = lerp(h, lerp(W - .55, h, v), k); }
    if (!M.ice && W > -1e8 && h < W - .6) h = W - .6 - .25 * (1 - exp((h - W + .6) * .8)); return h * (1 - .75 * g) + add;
  }
  function dunes(x, z) {
    if (GE) { const h = geo(x, z) - R0H; return h + M.detail(x, z, noise, h); } if (M.land) return land(x, z);
    const wx = x + 26 * noise(x / 210 + 9, z / 210), wz = z + 26 * noise(x / 210, z / 210 + 31);
    const n1 = noise(wx / 250, wz / 170), r1 = 1 - sqrt(n1 * n1 + 0.0012);
    const n2 = noise(wx / 88 + 40, wz / 62), r2 = 1 - sqrt(n2 * n2 + 0.003);
    const m = 0.55 + 0.45 * noise(x / 600 + 5, z / 600 - 8);
    let h = r1 * r1 * 20 * m + r2 * r2 * 3.2 * (0.5 + m * .5) + 9 * noise(x / 520, z / 520 + 3) + 0.35 * noise(x / 17, z / 17);
    let g = 0, add = 0;
    for (const p of PEAKS) { if (p.rock) continue; const d2 = ((x - p.x) ** 2 + (z - p.z) ** 2) / (p.R * p.R); if (d2 < 9) { const e = exp(-d2); add += e * p.H; if (e > g) g = e; } }
    return h * (1 - 0.8 * g) + add;
  }
  // الأرض نفسها تحت الماي أو الجليد. وفوق الجليد نمشي على سطحه
  const height = M.ice ? (x, z) => max(bed(x, z), W) : (x, z) => bed(x, z);
  function bed(x, z) { const m = mount(x, z); if (!m) return ground(x, z); const mh = m.h, mt = m.t, mk = m.k, d = hypot(x - MT.x, z - MT.z); return ground(x, z) * sstep(MT.R * .9, MT.R * 1.2, d) * (1 - mt * .6) + mh; }
  function ground(x, z) {
    const d = abs(x - roadX(z)), ds = hypot(max(abs(x + 52) - 30, 0), max(abs(z) - 20, 0));
    const a = sstep(9, GE ? 130 : 85, d), b = sstep(2, 55, ds);
    if (a === 0 && b === 1) return roadH(z);
    let h = a > 0 ? lerp(roadH(z), dunes(x, z), a) : roadH(z);
    return b < 1 ? h * b : h;
  }
  const onRoad = (x, z) => abs(x - roadX(z)) < 4.6 || (x > -76 && x < -6 && abs(z) < 12);
  const rocky = (x, z) => { const m = mount(x, z); return m ? m.k : 0; };
  const mudAt = (x, z) => M.muddy !== undefined && noise(x / 52 + 20, z / 47) > M.muddy;
  // 0 أرض الخريطة، 1 شارع، 2 صخر، 3 جليد، 4 وحل أو ماي
  // و5 أرض صلبة: سبخة أو حصى
  const surf = (x, z, h) => onRoad(x, z) ? 1 : M.hard ? (M.hard(x, z, h === undefined ? height(x, z) : h, noise, top) ? 5 : 0) : GE ? 0 : rocky(x, z) > .5 ? 2 : W < -1e8 ? 0 : (h === undefined ? h = height(x, z) : h) <= W + .001 ? (M.ice ? 3 : 4) : mudAt(x, z) ? 4 : 0;
  function normal(x, z, out) { const e = 0.35; return out.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); }

  // ---- خامات مرسومة
  function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
  function tex(w, h, draw, o = {}) {
    const t = new THREE.CanvasTexture(canvas(w, h, draw)); if (!o.linear) t.colorSpace = THREE.SRGBColorSpace;
    if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = o.aniso || 8; return t;
  }
  function sandMaps() {
    const N = 512, H = new Float32Array(N * N), T = 2 * PI;
    const r = rng(5), sp = new Float32Array(N * N).map(() => r());
    // ضجيج يتكرر بدون ما يبين الحد، للثلج والعشب
    const lat = n => { const v = new Float32Array(n * n).map(() => r()); return (u, w) => { const X = u * n, Y = w * n, i = floor(X), j = floor(Y), f = X - i, g = Y - j, F = f * f * (3 - 2 * f), G = g * g * (3 - 2 * g), q = (a, b) => v[((j + b) % n) * n + (i + a) % n]; return lerp(lerp(q(0, 0), q(1, 0), F), lerp(q(0, 1), q(1, 1), F), G); }; };
    if (M.tex !== 'sand') { const snow = M.tex === 'snow', a = lat(5), b = lat(13), c = lat(37), d = lat(snow ? 90 : 128), e = lat(64); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N; H[y * N + x] = snow ? a(u, v) * .8 + b(u, v) * .4 + c(u, v) * .1 + sp[y * N + x] * .07 : a(u, v) * .3 + b(u, v) * .35 + c(u, v) * .35 + abs(d(u, (v * 3) % 1) - .5) * .55 + e((u * 2) % 1, v) * .3 + sp[y * N + x] * .2; } } else
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N * T, v = y / N * T;
      const w = 0.9 * sin(u * 2 + sin(v * 3)) + 0.5 * sin(v * 5 + 2 * sin(u)) + .35 * sin(u * 5 - v * 2);
      const a = sin(v * 26 + w * 1.5) * .5 + .5; H[y * N + x] = a * a * (0.65 + .35 * sin(u * 3 + v * 2)) + sp[y * N + x] * 0.16;
    }
    const nm = tex(N, N, (c) => {
      const im = c.createImageData(N, N), d = im.data;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const hx = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N], hy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x], i = (y * N + x) * 4;
        const k = 1 / hypot(hx * 1.4, hy * 1.4, 1); d[i] = 128 - hx * 1.4 * k * 127; d[i + 1] = 128 + hy * 1.4 * k * 127; d[i + 2] = 128 + k * 127; d[i + 3] = 255;
      } c.putImageData(im, 0, 0);
    }, { linear: true, repeat: true });
    const cm = tex(N, N, (c) => {
      const im = c.createImageData(N, N), d = im.data;
      const con = M.tex === 'grass' ? 138 : M.tex === 'snow' ? 22 : 30, off = M.tex === 'grass' ? 118 : 212; for (let i = 0; i < N * N; i++) { const v = off + H[i] * con + (sp[i] - .5) * (M.tex === 'grass' ? 46 : M.tex === 'snow' ? 16 : 34); d[i * 4] = v; d[i * 4 + 1] = v * .985; d[i * 4 + 2] = v * .96; d[i * 4 + 3] = 255; }
      c.putImageData(im, 0, 0);
    }, { repeat: true });
    return { nm, cm };
  }

  // ---- بلاطات التضاريس
  let scene, sandMat, farMat; const fine = new Map(), coarse = new Map(); const queue = [];
  const [C0, C1, C2] = M.col.map(c => new THREE.Color(c)), CP = M.patch && new THREE.Color(M.patch[0]), CS = new THREE.Color(M.shore || 0), CM = new THREE.Color(M.mudc || 0), CW = new THREE.Color(M.water ? M.water.c : 0), CF = new THREE.Color(M.flatc || 0), CT = new THREE.Color(), CR = new THREE.Color(), R0 = new THREE.Color(0x54453b), R1 = new THREE.Color(0x85705f), R2 = new THREE.Color(0xb59877);
  const idxCache = {};
  function grid(n) { if (idxCache[n]) return idxCache[n]; const a = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i, q = p + n + 1; a.push(p, q, p + 1, p + 1, q, q + 1); } return idxCache[n] = new THREE.BufferAttribute(new Uint16Array(a), 1); }
  function buildTile(ox, oz, size, n, drop, mat, shadow) {
    const s = size / n, w = n + 3, hs = new Float32Array(w * w);
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const h = bed(ox + (i - 1) * s, oz + (j - 1) * s); hs[j * w + i] = drop ? max(h, W) : h; }
    const V = (n + 1) * (n + 1), pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), col = new Float32Array(V * 3), rk = new Float32Array(V), uv = new Float32Array(V * 2);
    let k = 0, lo = 1e9, hi = -1e9;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) {
      const c = (j + 1) * w + i + 1, h = hs[c], nx = hs[c - 1] - hs[c + 1], nz = hs[c - w] - hs[c + w], ny = 2 * s, l = 1 / hypot(nx, ny, nz);
      const X = ox + i * s, Z = oz + j * s; if (h < lo) lo = h; if (h > hi) hi = h;
      pos[k * 3] = i * s; pos[k * 3 + 1] = h - drop; pos[k * 3 + 2] = j * s; nor[k * 3] = nx * l; nor[k * 3 + 1] = ny * l; nor[k * 3 + 2] = nz * l;
      const sl = 1 - ny * l, cv = (hs[c] * 4 - hs[c - 1] - hs[c + 1] - hs[c - w] - hs[c + w]) / (s * s);
      CT.copy(C0).lerp(C1, clamp(sl * 3.2 + noise(X / 130, Z / 130) * .25, 0, 1)).lerp(C2, clamp(cv * 2.2, 0, .8));
      if (M.land) {
        if (M.tint) M.tint(CT, X, Z, h, noise, top);
        if (M.flat !== undefined) CT.lerp(CF, (1 - sstep(M.flat, M.flat + 3.5, h)) * (.82 + .18 * noise(X / 60, Z / 60)));
        if (CP) { const v = noise(X / M.patch[1] + 11, Z / M.patch[1]) + noise(X / 9, Z / 9) * .25; CT.lerp(CP, sstep(M.patch[2], M.patch[2] + .35, v) * M.patch[3]); } if (M.muddy !== undefined) CT.lerp(CM, sstep(M.muddy - .1, M.muddy + .06, noise(X / 52 + 20, Z / 47)) * .85);
        if (h < W + 1.1) { CT.lerp(CS, 1 - sstep(.1, 1.1, h - W)); if (drop && h <= W + .01) CT.copy(CW); } const q = noise(X / 21, Z / 21) * .07 + 1; CT.r *= q; CT.g *= q; CT.b *= q;
      }
      if (M.hard && M.hard(X, Z, h, noise, top)) rk[k] = -M.rough;
      const rr = rocky(X, Z); if (rr > 0) { rk[k] = rr; const v = noise(X / 16, Z / 16) * .5 + .5; CT.lerp(CR.copy(R0).lerp(R1, v).lerp(R2, trail.t * .8), rr); }
      col[k * 3] = CT.r; col[k * 3 + 1] = CT.g; col[k * 3 + 2] = CT.b; uv[k * 2] = X / 5; uv[k * 2 + 1] = -Z / 5;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('rk', new THREE.BufferAttribute(rk, 1)); g.setIndex(grid(n));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(size / 2, (lo + hi) / 2 - drop, size / 2), hypot(size * .71, (hi - lo) / 2));
    const m = new THREE.Mesh(g, mat); m.position.set(ox, 0, oz); m.receiveShadow = shadow; m.castShadow = shadow; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); return m;
  }
  const LV = [{ m: fine, size: 64, n: 36, r: 3, drop: 0 }, { m: coarse, size: 320, n: 36, r: 5, drop: 2.6 }];
  const farBox = { value: new THREE.Vector4() };   // البعيد ما ينرسم وين ما القريب موجود
  function tiles(px, pz, all) {
    queue.length = 0;
    LV.forEach((L, li) => {
      const ci = floor(px / L.size), cj = floor(pz / L.size);
      for (const [key, t] of L.m) if (max(abs(t.i - ci), abs(t.j - cj)) > L.r + 1) { scene.remove(t.mesh); t.mesh.geometry.dispose(); L.m.delete(key); }
      for (let j = -L.r; j <= L.r; j++) for (let i = -L.r; i <= L.r; i++) { const a = ci + i, b = cj + j, key = a + ',' + b; if (!L.m.has(key)) queue.push({ L, li, a, b, key, d: hypot(i, j) * (li ? 1.5 : 1) }); }
    });
    const L0 = LV[0], full = () => { const ci = floor(px / L0.size), cj = floor(pz / L0.size); farBox.value.set((ci - L0.r) * L0.size + 1, (cj - L0.r) * L0.size + 1, (ci + L0.r + 1) * L0.size - 1, (cj + L0.r + 1) * L0.size - 1); }; if (all || !queue.some(q => !q.li)) full();
    queue.sort((a, b) => a.d - b.d); const lim = all ? 1e9 : 2;
    for (let q = 0; q < min(lim, queue.length); q++) { const { L, li, a, b, key } = queue[q]; L.m.set(key, { i: a, j: b, mesh: buildTile(a * L.size, b * L.size, L.size, L.n, L.drop, li ? farMat : sandMat, !li) }); }
  }

  // ---- السما
  const sky = { top: new THREE.Color(), hor: new THREE.Color(), sun: new THREE.Vector3(), glow: new THREE.Color() };
  let skyMesh, skyMat, sun, hemi, sunBase = 1;
  const TIMES = {
    dawn: { ar: 'الفجر', top: 0x46587e, hor: 0xd9b3a4, glow: 0xffb98e, sun: [-0.62, 0.13, 0.6], si: 1.7, sc: 0xffc9a4, hi: 1.35, hs: 0x98a6cc, hg: 0x8a6250, cl: .5, ex: 1.05 },
    day: { ar: 'الظهر', top: 0x7f95ac, hor: 0xdcd5ca, glow: 0xffe9c8, sun: [0.55, 0.50, 0.42], si: 3.1, sc: 0xfff0d8, hi: 1.15, hs: 0xc9d6e6, hg: 0xb07a52, cl: .85, ex: .95 },
    asr: { ar: 'العصر', top: 0x6d8bb0, hor: 0xecd0a8, glow: 0xffd79a, sun: [0.78, 0.36, 0.1], si: 3.5, sc: 0xffdda8, hi: 1.25, hs: 0xbccbe2, hg: 0xb4774a, cl: .6, ex: .97 },
    sunset: { ar: 'المغرب', top: 0x54658f, hor: 0xf3b583, glow: 0xff9a4a, sun: [0.72, 0.24, 0.5], si: 3.4, sc: 0xffc48a, hi: 1.6, hs: 0xa8a8d0, hg: 0xa0603c, cl: .6, ex: 1 },
    night: { ar: 'الليل', top: 0x070b18, hor: 0x1b2338, glow: 0x6f86b8, sun: [-0.4, 0.55, 0.5], si: .55, sc: 0x9db4e8, hi: .32, hs: 0x5a6c98, hg: 0x3a2c28, cl: .25, ex: 1.15 },
  };
  function initSky() {
    skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: sky.top }, hor: { value: sky.hor }, glow: { value: sky.glow }, sun: { value: sky.sun }, cl: { value: .8 }, t: { value: 0 }, stars: { value: 0 } },
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,glow,sun;uniform float cl,t,stars;
      float h(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.75,y),.6));
      float s=max(dot(v,normalize(sun)),0.);c+=glow*(pow(s,8.)*.18+pow(s,90.)*.5+smoothstep(.9994,.9998,s)*3.);
      vec2 p=v.xz/(y+.16)*1.1+t;float f=n(p)*.5+n(p*2.1+3.)*.27+n(p*4.3+7.)*.15+n(p*9.)*.08;float k=smoothstep(.36,.78,f)*cl*smoothstep(.0,.16,y);
      vec3 cc=mix(hor*1.02,top*.72,smoothstep(.5,.85,f))+glow*pow(s,5.)*.15;c=mix(c,cc,k);
      if(stars>0.){vec2 q=floor(v.xz/(y+.3)*150.);float r=h(q);c+=step(.9965,r)*stars*(1.-k)*smoothstep(.02,.3,y)*(.3+r*.5);}
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    skyMesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 20), skyMat); skyMesh.frustumCulled = false; skyMesh.renderOrder = -10; scene.add(skyMesh);
    sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 10, far: 420 }); sun.shadow.bias = -0.00035; sun.shadow.normalBias = .028; sun.shadow.radius = 1.4;
    hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(sun, sun.target, hemi);
  }
  let cur = 'day';
  // لون السما والأرض حسب الخريطة، وأقل بالليل والمغرب
  function tinted(k) { const T = TIMES[k], m = M.sky; if (!m) return T; const q = m.k * ({ day: 1, asr: .75, dawn: .55, sunset: .3, night: .12 })[k], mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex(); return { ...T, top: mix(T.top, m.top, q), hor: mix(T.hor, m.hor, q), hg: mix(T.hg, m.hg, k === 'night' ? .4 : .8), si: T.si * (M.ice ? .8 : 1), hi: T.hi * (M.ice ? .85 : 1) }; }
  function setTime(k, renderer) {
    const T = tinted(k); cur = k; sky.top.set(T.top); sky.hor.set(T.hor); sky.glow.set(T.glow); sky.sun.set(...T.sun).normalize(); skyMat.uniforms.cl.value = T.cl; skyMat.uniforms.stars.value = k === 'night' ? 1 : 0;
    sun.color.set(T.sc); sunBase = sun.intensity = T.si; hemi.intensity = T.hi; hemi.color.set(T.hs); hemi.groundColor.set(T.hg); renderer.toneMappingExposure = T.ex;
    scene.fog.color.set(T.hor); scene.fog.density = (k === 'night' ? .0021 : .00135) * M.fog;
    // خريطة انعكاس بسيطة للصبغ والجام
    const s2 = new THREE.Scene(), m = skyMat.clone(); m.uniforms.top.value = sky.top; m.uniforms.hor.value = sky.hor; m.uniforms.glow.value = sky.glow; m.uniforms.sun.value = sky.sun;
    s2.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), m)); const g = new THREE.Mesh(new THREE.CircleGeometry(49, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(T.hg).multiplyScalar(k === 'night' ? .25 : .6) })); g.rotation.x = -PI / 2; g.position.y = -2; s2.add(g);
    const pm = new THREE.PMREMGenerator(renderer); const old = scene.environment; scene.environment = pm.fromScene(s2, .02).texture; pm.dispose(); if (old) old.dispose();
  }

  // ---- الشجر والحشايش
  let bushes, trees, poles, water, fall, lastCell = ''; const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function plantTex(kind) {
    return tex(256, 256, (c, w, h) => {
      const r = rng(kind === 'tree' ? 21 : 9); c.lineCap = 'round';
      const branch = (x, y, a, l, t, dep) => {
        const x2 = x + cos(a) * l, y2 = y + sin(a) * l; c.strokeStyle = dep > 2 ? '#4d3b29' : '#6a5a3a'; c.lineWidth = t; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
        if (dep <= 1) for (let i = 0; i < 16; i++) { c.fillStyle = ['#5f6a3c', '#737a48', '#4c5631', '#878a58'][floor(r() * 4)]; c.beginPath(); c.ellipse(x2 + (r() - .5) * 34, y2 + (r() - .5) * 26, 1.5 + r() * 3, 1 + r() * 2, r() * 3, 0, 7); c.fill(); }
        if (dep > 0) for (let i = 0; i < 3; i++) branch(x2, y2, a + (r() - .5) * 1.5, l * (.62 + r() * .25), t * .62, dep - 1);
      };
      if (kind === 'tree') { branch(128, 254, -PI / 2 + .1, 62, 9, 4); } else for (let i = 0; i < 9; i++) branch(128 + (r() - .5) * 30, 254, -PI / 2 + (i - 4) * .3, 50 + r() * 30, 3, 2);
    });
  }
  function crossGeo(w, h) {
    const p = [], u = [], n = [], ix = []; for (let k = 0; k < 3; k++) { const a = k * PI / 3, x = cos(a) * w / 2, z = sin(a) * w / 2, b = k * 4; p.push(-x, -.15, -z, x, -.15, z, x, h, z, -x, h, -z); u.push(0, 0, 1, 0, 1, 1, 0, 1); for (let i = 0; i < 4; i++) n.push(0, 1, 0); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g;
  }
  let rocksM, rockList = []; const NR = 240, NB = M.land ? 900 : 520, NT = M.land ? 760 : 90, NP = 44; let wires, signs = [];
  function initProps() {
    const mk = (k, g, n) => {
      const two = Plants.two(k), mt = new THREE.MeshLambertMaterial({ map: Plants.has(k) ? Plants.tex(k, tex, rng) : plantTex(k), alphaTest: .35, side: THREE.DoubleSide }), pick = s => { if (two) s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x=(vMapUv.x+floor(fract(sin(dot(floor(instanceMatrix[3].xz*4.),vec2(12.9,78.2)))*437.5)*2.))*.5;'); };
      mt.onBeforeCompile = s => { pick(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb/=max(diffuseColor.a,.2);').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; mt.customProgramCacheKey = () => 'plant' + two;
      const m = new THREE.InstancedMesh(g, mt, n); if (two) { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mt.map, alphaTest: .35, side: THREE.DoubleSide }); d.onBeforeCompile = pick; m.customDepthMaterial = d; } m.castShadow = k !== 'grass' && k !== 'reed' || !lite; m.frustumCulled = false; scene.add(m); return m; };
    bushes = mk(M.bush.kind, crossGeo(M.bush.w, M.bush.h), NB); trees = mk(M.tree.kind, crossGeo(M.tree.w, M.tree.h), NT);
    const pm = new THREE.MeshLambertMaterial({ color: 0x5b4a3c }), pg = Car3D.merge([new THREE.CylinderGeometry(.1, .15, 9, 7).translate(0, 4.5, 0), new THREE.BoxGeometry(2.4, .12, .12).translate(0, 8.5, 0)]);
    { // صخور حوالين الجبل، بعيد عن الطريق
      const r = rng(77), g = new THREE.IcosahedronGeometry(1, 1), q = new THREE.Quaternion(), e = new THREE.Euler(); { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .34 * noise(p.getX(i) * 1.7 + 3, p.getY(i) * 1.7 + p.getZ(i) * 2.3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); } rocksM = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x75655a, roughness: 1, flatShading: true, envMapIntensity: .25 }), NR); let n = 0;
      while (n < NR && !GE) { const a = r() * 7, d = MT.T + 12 + r() * (MT.R * 1.12 - MT.T), x = MT.x + cos(a) * d, z = MT.z + sin(a) * d, s = .35 + r() * r() * 1.9, y = height(x, z); if (mount(x, z) && trail.t > .02) continue; rocksM.setMatrixAt(n++, M4.compose(V1.set(x, y + s * .15, z), q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)), V2.set(s * (1 + r() * .5), s * (.6 + r() * .4), s))); rockList.push([x, y + s * .15, z, s * .95]); }
      if (GE) rocksM.count = 0; rocksM.castShadow = rocksM.receiveShadow = true; rocksM.frustumCulled = false; scene.add(rocksM); }
    poles = new THREE.InstancedMesh(pg, pm, NP); poles.castShadow = true; poles.frustumCulled = false; scene.add(poles);
    wires = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 2 * 8 * 6), 3)), new THREE.LineBasicMaterial({ color: 0x3a342f })); wires.frustumCulled = false; scene.add(wires);
  }
  const ring = []; for (let j = -10; j <= 10; j++) for (let i = -10; i <= 10; i++) ring.push([i, j]); ring.sort((a, b) => hypot(...a) - hypot(...b));   // الأقرب أول
  const hash = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // أماكن ما ينبت فيها شجر: مسارات السباق
  const clear = new Set(), ck = (x, z) => floor(x / 8) + ',' + floor(z / 8), pk = (x, z) => Math.round(x * 4) + ',' + Math.round(z * 4), felled = new Map(), crushed = new Set(), trim = m => { if (m.size > 400) for (const k of m.keys()) { m.delete(k); if (m.size <= 300) break; } }, Q2 = new THREE.Quaternion(), FM = new THREE.Matrix4();
  function keepClear(path) { for (let i = 1; i < path.length; i++) { const [a, b] = path[i - 1], [c, d] = path[i], n = Math.ceil(hypot(c - a, d - b) / 5); for (let k = 0; k <= n; k++) for (const o of [-8, 0, 8]) for (const e of [-8, 0, 8]) clear.add(ck(lerp(a, c, k / n) + o, lerp(b, d, k / n) + e)); } lastCell = ''; }
  // الأشياء الصلبة قريب من نقطة: [س، ص، نص القطر، شجرة؟، رقمها]
  const near = [], extra = [];   // extra: مخيمات وجِمال
  function solids(x, z) {
    near.length = 0; for (const o of extra) if (abs(o[0] - x) < 6 && abs(o[1] - z) < 6) near.push(o); const e = trees.instanceMatrix.array; for (let i = 0; i < trees.count; i++) { const X = e[i * 16 + 12], Z = e[i * 16 + 14]; if (abs(X - x) < 6 && abs(Z - z) < 6 && !felled.has(pk(X, Z))) near.push([X, Z, M.tree.r * hypot(e[i * 16], e[i * 16 + 2]) + .12, 1, i]); }
    const k = Math.round(z / 46) * 46, rx = roadX(k) + 17; if (abs(rx - x) < 6 && abs(k - z) < 6) near.push([rx, k, .2, 0, 0]);
    const si = Math.round((z - 180) / 700) * 700 + 180; if (abs(si - z) < 6) for (const o of [-10.5, -7.5]) near.push([roadX(si) + o, si, .12, 0, 0]);
    const c = camNear(z); if (abs(c - z) < 6) near.push([roadX(c) + 7, c, .25, 0, 0]); return near;
  }
  function fell(i, dx, dz) { const e = trees.instanceMatrix.array, X = e[i * 16 + 12], Z = e[i * 16 + 14]; trim(felled); trees.getMatrixAt(i, FM); felled.set(pk(X, Z), { i, a: 0, v: .6, q0: new THREE.Quaternion().setFromRotationMatrix(FM.extractRotation(FM)), ax: new THREE.Vector3(dz, 0, -dx).normalize() }); }
  function falling(dt) { let ch = false; for (const f of felled.values()) { if (f.a >= 1.42) continue; f.v += dt * 6; f.a = min(1.42, f.a + f.v * dt); trees.getMatrixAt(f.i, FM); FM.decompose(V1, Q2, V2); trees.setMatrixAt(f.i, FM.compose(V1, Q2.setFromAxisAngle(f.ax, f.a).multiply(f.q0), V2)); ch = true; } if (ch) trees.instanceMatrix.needsUpdate = true; }
  // حشيشة تحت السيارة: تنداس وما ترجع
  function trample(x, z) { const e = bushes.instanceMatrix.array; let n = 0; for (let i = 0; i < bushes.count; i++) { const o = i * 16, X = e[o + 12], Z = e[o + 14]; if (abs(X - x) > 2 || abs(Z - z) > 2 || hypot(X - x, Z - z) > 1.7) continue; const k = pk(X, Z); if (crushed.has(k)) continue; trim(crushed); crushed.add(k); e[o + 5] *= .3; n++; } if (n) bushes.instanceMatrix.needsUpdate = true; return n; }
  // كاميرات السرعة على الشارع
  const CG = 1400, camNear = z => Math.round((z - 420) / CG) * CG + 420; let cams;
  function initCams() {
    const M = (c, e) => new THREE.MeshStandardMaterial({ color: c, roughness: .5, metalness: .2, emissive: e || 0, emissiveIntensity: e ? 1.5 : 0 }), g = new THREE.Group(), q = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o; };
    q(Car3D.merge([new THREE.CylinderGeometry(.09, .12, 3.4, 8).translate(0, 1.7, 0), Car3D.rbox(.75, .95, .6, .08, 0, 3.6, 0)]), M(0xd9dadb)); q(Car3D.merge([-1, 1].flatMap(s => [Car3D.rbox(.56, .34, .04, .02, 0, 3.8, s * .31), Car3D.rbox(.56, .22, .04, .02, 0, 3.42, s * .31)])), M(0x0d1014)); g.userData.fl = q(Car3D.merge([-1, 1].map(s => Car3D.rbox(.4, .12, .05, .01, 0, 3.42, s * .32))), M(0xffffff, 0xff4a2a));
    const sm = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: .5, map: tex(128, 128, (c) => { c.fillStyle = '#c8202c'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 47, 0, 7); c.fill(); c.fillStyle = '#111'; c.font = '800 50px Montserrat,Arial'; c.textAlign = 'center'; c.fillText('100', 64, 82); }) });
    cams = [0, 1, 2].map(() => { const G = new THREE.Group(), a = g.clone(); G.add(a); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), sm), b = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 3, 6), g.children[0].material); o.position.set(0, 3, s * 110); o.rotation.y = s < 0 ? PI : 0; b.position.set(0, 1.5, s * 110 - s * .05); b.castShadow = true; G.add(o, b); G.userData[s] = [o, b]; } scene.add(G); return G; });
  }
  function placeCams(pz) { const c = camNear(pz); cams.forEach((G, k) => { const z = c + (k - 1) * CG, x = roadX(z) + 7, y = height(x, z); if (G.position.z === z && G.position.y === y) return; G.position.set(x, y, z); for (const s of [-1, 1]) { const Z = z + s * 110, X = roadX(Z) + 6.5, Y = height(X, Z); for (const o of G.userData[s]) { o.position.x = X - x; o.position.y = Y - y + (o === G.userData[s][0] ? 3 : 1.5); } } }); }
  function props(px, pz) {
    const S = 34, ci = floor(px / S), cj = floor(pz / S), key = ci + ',' + cj; if (key === lastCell) return; lastCell = key;
    let b = 0, t = 0; const TP = 1 - M.tree.p, TM = M.tree.min || .6, GV = M.grove;
    for (const [i, j] of ring) {
      const a = ci + i, c = cj + j, cnt = floor(hash(a, c, 1) * M.dense * (noise(a / 7, c / 7) * .5 + .7));
      for (let k = 0; k < cnt; k++) {
        const x = (a + hash(a, c, k * 5 + 2)) * S, z = (c + hash(a, c, k * 5 + 3)) * S; if (abs(x - roadX(z)) < 10 || rocky(x, z) > .05 || (abs(x + 50) < 50 && abs(z) < 24)) continue;
        if (clear.size && clear.has(ck(x, z))) continue; const big = hash(a, c, k * 5 + 4), s = .55 + big * 1.1; Q.setFromAxisAngle(UP, big * 30); const y = height(x, z); if (y < W + .15 && !(M.tree.wet && y > W - .6 && hash(a, c, k + 9) < .6)) continue; const fl = felled.get(pk(x, z)), cr = crushed.has(pk(x, z));
        if (big > TP && (!GV || noise(x / GV[0] + 40, z / GV[0]) > GV[1] - .9 * (big - TP) / M.tree.p)) { if (t >= NT) continue; if (fl) { fl.i = t; fl.q0 = Q.clone(); Q.premultiply(Q2.setFromAxisAngle(fl.ax, fl.a)); } trees.setMatrixAt(t++, M4.compose(V1.set(x, y, z), Q, V2.setScalar(TM + hash(a, c, k + 77) * .6))); } else if (b < NB) bushes.setMatrixAt(b++, M4.compose(V1.set(x, y, z), Q, V2.set(s, s * (cr ? .25 : .7 + .5 * hash(a, c, k + 50)), s)));
      }
    }
    bushes.count = b; trees.count = t; bushes.instanceMatrix.needsUpdate = trees.instanceMatrix.needsUpdate = true;
    // الأعمدة والأسلاك
    const z0 = floor(pz / 46) - NP / 2, wp = wires.geometry.attributes.position; let w = 0; Q.identity();
    const P0 = k => { const z = (z0 + k) * 46, x = roadX(z) + 17; return [x, height(x, z), z]; };
    for (let k = 0; k < NP; k++) {
      const a = P0(k), e = P0(k + 1); poles.setMatrixAt(k, M4.compose(V1.set(...a), Q, V2.setScalar(1)));
      for (const o of [-1.1, 1.1]) for (let s = 0; s < 8; s++) for (const f of [s / 8, (s + 1) / 8]) wp.setXYZ(w++, lerp(a[0], e[0], f) + o, lerp(a[1], e[1], f) + 8.55 - 1.3 * 4 * f * (1 - f), lerp(a[2], e[2], f));
    }
    poles.instanceMatrix.needsUpdate = true; wp.needsUpdate = true; roadUpdate(pz); placeCams(pz);
    for (let k = 0; k < signs.length; k++) { const zi = floor(pz / 700) + k - 1, z = zi * 700 + 180, x = roadX(z) - 9; signs[k].position.set(x, height(x, z), z); }
  }

  // ---- الشارع
  let road, roadI = null; const RN = 260, RS = 6;
  function initRoad() {
    const t = tex(256, 512, (c, w, h) => {
      const r = rng(3); c.fillStyle = '#54504d'; c.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { const v = 50 + r() * 70; c.fillStyle = `rgba(${v + 8},${v + 3},${v},.35)`; c.fillRect(r() * w, r() * h, 1.6, 1.6); }
      c.fillStyle = 'rgba(40,37,35,.35)'; for (const x of [62, 104, 150, 192]) c.fillRect(x - 9, 0, 18, h);
      c.fillStyle = '#d9d4c8'; c.fillRect(126, 0, 5, h * .42); c.fillStyle = '#d9b44c'; c.fillRect(22, 0, 5, h); c.fillRect(229, 0, 5, h);
      for (let i = 0; i < 900; i++) { const e = r() * r() * 40, L = r() < .5; c.fillStyle = `rgba(${M.edge},${.12 + r() * .25})`; c.beginPath(); c.ellipse(L ? e : w - e, r() * h, 5 + r() * 9, 9 + r() * 20, 0, 0, 7); c.fill(); }
    }, { repeat: true });
    const g = new THREE.BufferGeometry(), V = (RN + 1) * 2; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(V * 2), 2)); const n = new Float32Array(V * 3); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    const ix = []; for (let i = 0; i < RN; i++) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); g.setIndex(ix);
    road = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: .82, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide })); road.receiveShadow = true; road.frustumCulled = false; scene.add(road);
    // مدخل الورشة
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(46, 15).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: 0x6d655d, roughness: .95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); pad.position.set(-25.5, .03, 0); pad.receiveShadow = true; scene.add(pad);
    const sg = (lines) => {
      const G = new THREE.Group(), m = new THREE.MeshStandardMaterial({ map: tex(512, 256, (c, w, h) => { c.fillStyle = '#1d4fa8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 8; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#fff'; c.font = '600 72px Alexandria, Tahoma, sans-serif'; c.direction = 'rtl'; lines.forEach((l, i) => { c.textAlign = 'right'; c.fillText(l[0], w - 42, 102 + i * 92); c.textAlign = 'left'; c.direction = 'ltr'; c.fillText(l[1], 42, 102 + i * 92); c.direction = 'rtl'; }); }), roughness: .5 });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), m); p.position.y = 4; p.rotation.y = PI; const b = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.3, .06), new THREE.MeshStandardMaterial({ color: 0x8a8d90 })); b.position.set(0, 4, .05); G.add(p, b);
      for (const x of [-1.5, 1.5]) { const q = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 4, 8), b.material); q.position.set(x, 2, .1); q.castShadow = true; G.add(q); } b.castShadow = true; scene.add(G); return G;
    };
    { const [[a, b], [c, d]] = M.signs; signs = [sg([[a, '120'], [b, '90']]), sg([[c, '1'], [d, '3']]), sg([[a, '118'], [b, '92']])]; }
  }
  function roadUpdate(pz) {
    const k = floor(pz / (RS * 4)) * 4; if (k === roadI) return; roadI = k; const p = road.geometry.attributes.position, u = road.geometry.attributes.uv;
    for (let i = 0; i <= RN; i++) { const z = (k + i - RN / 2) * RS, x = roadX(z), dx = (roadX(z + 1) - roadX(z - 1)) / 2, l = 1 / hypot(dx, 1); for (const s of [0, 1]) { const o = s ? 4.6 : -4.6; p.setXYZ(i * 2 + s, x + o * l, roadH(z) * (1) + .05, z - o * dx * l); u.setXY(i * 2 + s, s, (k + i) * RS / 12); } }
    // عند الورشة الأرض مسطحة
    for (let i = 0; i <= (RN + 1) * 2 - 1; i++) p.setY(i, height(p.getX(i), p.getZ(i)) + .05);
    p.needsUpdate = u.needsUpdate = true;
  }

  // ---- آثار التواير
  const TN = 5200; let track, trackH = 0; const last = {};
  function initTracks() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 12), 3)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(TN * 4), 1)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(TN * 8), 2)); const ix = new Uint32Array(TN * 6); for (let i = 0; i < TN; i++) { const b = i * 4; ix.set([b, b + 2, b + 1, b + 1, b + 2, b + 3], i * 6); } g.setIndex(new THREE.BufferAttribute(ix, 1));
    for (const k of ['position', 'a', 'uv']) g.attributes[k].setUsage(THREE.DynamicDrawUsage);
    track = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide, uniforms: { lum: { value: 1 }, c0: { value: new THREE.Vector3(...M.rut) }, c1: { value: new THREE.Vector3(...M.lip) } },
      vertexShader: 'attribute float a;varying float A;varying vec2 U;varying float D;void main(){A=a;U=uv;vec4 m=modelViewMatrix*vec4(position,1.);D=-m.z;gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying float A;varying vec2 U;varying float D;uniform float lum;uniform vec3 c0,c1;void main(){float e=abs(U.x-.5)*2.;float rut=smoothstep(.78,.5,e);float lip=smoothstep(1.,.86,e)*smoothstep(.66,.84,e);float tr=.75+.25*step(.5,fract(U.y*5.+abs(U.x-.5)*1.5));float al=(rut*.42*tr+lip*.28)*A*smoothstep(190.,60.,D);vec3 c=mix(c0,c1,lip/(lip+rut+.001));gl_FragColor=vec4(c*lum,al);}' })); track.frustumCulled = false; track.renderOrder = 1; scene.add(track);
  }
  function addTrack(id, x, z, dx, dz, w, a) {
    const L = last[id]; if (L && hypot(x - L.x, z - L.z) < .38) return; const l = hypot(dx, dz) || 1, ox = dz / l * w, oz = -dx / l * w;
    const N = { x, z, a, v: L ? L.v + hypot(x - L.x, z - L.z) : 0, p: [x - ox, height(x - ox, z - oz) + .035, z - oz, x + ox, height(x + ox, z + oz) + .035, z + oz] };
    if (L && hypot(x - L.x, z - L.z) < 2.5 && (a > .02 || L.a > .02)) {
      const g = track.geometry.attributes, i = trackH; g.position.array.set(L.p, i * 12); g.position.array.set(N.p, i * 12 + 6); g.a.array.set([L.a, L.a, a, a], i * 4); g.uv.array.set([0, L.v, 1, L.v, 0, N.v, 1, N.v], i * 8);
      for (const [k, s] of [['position', 12], ['a', 4], ['uv', 8]]) { const at = g[k]; at.updateRange.offset = 0; at.updateRange.count = -1; at.needsUpdate = true; } trackH = (trackH + 1) % TN;
    } last[id] = N;
  }

  // ---- الغبار
  // سحابة الغبار من رسمة وحدة تلف وتذوب، والشمس تنوّرها من جهتها. وحبيبات الرمل لحالها ثقيلة وتنزل بسرعة
  const DN = 620, GN = 640; let dust, grit, dH = 0, gH = 0; const dv = new Float32Array(DN * 3), dl = new Float32Array(DN), dm = new Float32Array(DN), ds = new Float32Array(DN), gv = new Float32Array(GN * 3), gl = new Float32Array(GN), gy = new Float32Array(GN), SV = new THREE.Vector3();
  const pts = (n, o) => { const g = new THREE.BufferGeometry(); for (const k in o) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * o[k]), o[k])); return g; };
  function initDust() {
    const cloud = tex(128, 128, (c, w, h) => { const r = rng(5), im = c.createImageData(w, h), L = [5, 10, 21, 43].map(n => ({ n, v: Float32Array.from({ length: (n + 2) ** 2 }, () => r()) })); const at = (l, x, y) => { const X = x * l.n, Y = y * l.n, i = floor(X), j = floor(Y), f = X - i, g = Y - j, F = f * f * (3 - 2 * f), G = g * g * (3 - 2 * g), q = (a, b) => l.v[(j + b) * (l.n + 2) + i + a]; return lerp(lerp(q(0, 0), q(1, 0), F), lerp(q(0, 1), q(1, 1), F), G); }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w, v = y / h, d = hypot(u - .5, v - .5) * 2, n = at(L[0], u, v) * .26 + at(L[1], u, v) * .34 + at(L[2], u, v) * .25 + at(L[3], u, v) * .15, e = clamp((1 - d) * 1.3 - .1 + (n - .5) * 1.3 * (1 - d * .5), 0, 1) * clamp((1 - d) * 5, 0, 1), i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = e * 255; im.data[i + 3] = 255; } c.putImageData(im, 0, 0); });
    const un = { c: { value: new THREE.Color(M.dust) }, k: { value: 800 }, lum: { value: 1 }, sv: { value: SV }, mx: { value: 420 }, m: { value: cloud } };
    dust = new THREE.Points(pts(DN, { position: 3, s: 1, a: 1, e: 2, w: 1 }), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: un,
      vertexShader: 'attribute float s;attribute float a;attribute float w;attribute vec2 e;varying float A,E,B;varying mat2 O;uniform float k,mx;void main(){B=w;vec4 m=modelViewMatrix*vec4(position,1.);A=a*smoothstep(.6,3.5,-m.z);E=e.y;float r=e.x*6.283+e.y*(e.x-.5)*2.5;O=mat2(cos(r),-sin(r),sin(r),cos(r));gl_Position=projectionMatrix*m;gl_PointSize=min(s*k/max(-m.z,.1),mx);if(a<=0.)gl_Position=vec4(2.,2.,2.,1.);}',
      fragmentShader: 'varying float A,E,B;varying mat2 O;uniform vec3 c,sv;uniform float lum;uniform sampler2D m;void main(){vec2 p=gl_PointCoord-.5;float d=texture2D(m,O*p+.5).r,f=smoothstep(E*.22,E*.22+.95,d)*1.35;if(f*A<.004)discard;vec3 n=vec3(p.x*2.,-p.y*2.,.75);float l=.62+.42*max(dot(normalize(n+(d-.5)*.6),sv),0.)+.12*d;gl_FragColor=vec4(mix(c,vec3(.78,.84,.84),B)*lum*l,f*A);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); dust.frustumCulled = false; dust.renderOrder = 5; scene.add(dust);
    grit = new THREE.Points(pts(GN, { position: 3, s: 1, a: 1 }), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color(M.grit) }, k: un.k, lum: un.lum },
      vertexShader: 'attribute float s;attribute float a;varying float A;uniform float k;void main(){vec4 m=modelViewMatrix*vec4(position,1.);A=a;gl_Position=projectionMatrix*m;gl_PointSize=clamp(s*k/max(-m.z,.1),2.,14.);if(a<=0.)gl_Position=vec4(2.,2.,2.,1.);}',
      fragmentShader: 'varying float A;uniform vec3 c;uniform float lum;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;gl_FragColor=vec4(c*lum*(1.15-gl_PointCoord.y*.5),A*smoothstep(.5,.25,r));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); grit.frustumCulled = false; grit.renderOrder = 4; scene.add(grit);
  }
  // wet: رشة ماي بدل الغبار
  function puff(x, y, z, vx, vy, vz, size, life, al, wet = 0) { if (!wet) al *= M.puff; const i = dH, g = dust.geometry.attributes; dH = (dH + 1) % DN; g.position.setXYZ(i, x, y, z); g.e.array[i * 2] = Math.random(); g.w.array[i] = wet; g.w.needsUpdate = true; dv.set([vx + Math.random() - .5, vy, vz], i * 3); dl[i] = dm[i] = life; ds[i] = size; dust.userData[i] = al; }
  function grain(x, y, z, vx, vy, vz, size) { const i = gH, g = grit.geometry.attributes; gH = (gH + 1) % GN; g.position.setXYZ(i, x, y, z); g.s.array[i] = size; g.a.array[i] = .9; gv.set([vx, vy, vz], i * 3); gl[i] = 1.5; gy[i] = y - .12; }
  function dustStep(dt) {
    const { position: p, s, a, e } = dust.geometry.attributes; let live = false;
    for (let i = 0; i < DN; i++) { if (dl[i] <= 0) { a.array[i] = 0; continue; } live = true; dl[i] -= dt; const t = 1 - max(dl[i], 0) / dm[i], j = i * 3, dr = 1 - 1.5 * dt; dv[j + 1] = dv[j + 1] * dr - 1.3 * dt * (1 - t); dv[j] = (dv[j] - 1.6) * dr + 1.6; dv[j + 2] *= dr; p.array[j] += dv[j] * dt; p.array[j + 1] += dv[j + 1] * dt; p.array[j + 2] += dv[j + 2] * dt; s.array[i] = ds[i] * (.9 + Math.sqrt(t) * 4); e.array[i * 2 + 1] = t; a.array[i] = dust.userData[i] * (1 - t * t) * min(1, t * 9); }
    if (live || dust.userData.was) for (const q of [p, s, a, e]) q.needsUpdate = true; dust.userData.was = live;
    const { position: P, a: B, s: Z } = grit.geometry.attributes; let g = false; for (let i = 0; i < GN; i++) { if (gl[i] <= 0) continue; g = true; gl[i] -= dt; const j = i * 3; gv[j + 1] -= 9.8 * dt; gv[j] *= 1 - .6 * dt; gv[j + 2] *= 1 - .6 * dt; for (let k = 0; k < 3; k++) P.array[j + k] += gv[j + k] * dt; if (P.array[j + 1] < gy[i] && gv[j + 1] < 0) gl[i] = 0; B.array[i] = gl[i] > 0 ? min(.9, gl[i] * 2) : 0; }
    if (g || grit.userData.was) for (const q of [P, B, Z]) q.needsUpdate = true; grit.userData.was = g;
  }

  // ---- بيارق فوق الطعوس
  const flags = [];
  function initFlags() {
    const pole = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: .5 }), cloth = new THREE.MeshStandardMaterial({ color: 0xc8202c, side: THREE.DoubleSide, roughness: .9 });
    for (const p of PEAKS) { p.y = height(p.x, p.z); const G = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, 7, 8), pole), b = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5, 12, 1), cloth); a.position.y = 3.3; b.position.set(1.35, 5.9, 0); a.castShadow = b.castShadow = true; G.add(a, b); G.position.set(p.x, p.y, p.z); scene.add(G); flags.push(b); }
  }

  function init(sc) {
    scene = sc; scene.fog = new THREE.FogExp2(0xffffff, .0014); const { nm, cm } = sandMaps();
    sandMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: cm, normalMap: nm, normalScale: new THREE.Vector2(M.bump, M.bump), roughness: M.ice ? .82 : 1, metalness: 0, envMapIntensity: .25 });
    // على الصخر تختفي موجات الرمل ويطلع تشقق
    const rockShade = far => s => { if (far) s.uniforms.box = farBox;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float rk;varying float vR;varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rk;vW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      ${far ? 'uniform vec4 box;' : ''}varying float vR;varying vec3 vW;float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}`)
        .replace('#include <normal_fragment_maps>', s.fragmentShader.includes('normal_fragment_maps') ? THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale*(1.-abs(vR));') : '')
        .replace('#include <color_fragment>', `#include <color_fragment>
      ${far ? 'if(vW.x>box.x&&vW.x<box.z&&vW.z>box.y&&vW.z<box.w)discard;' : ''}
      if(vR<-.01){float d=exp(-length(vW-cameraPosition)*.035),c=n3(vW*9.),b=n3(vW*3.1);diffuseColor.rgb*=1.+d*vR*((c-.5)*.5+(b-.5)*.35-smoothstep(.74,.8,n3(vW*5.3))*.35);}
      if(vR>.01){float w=n3(vW*.22)*3.,a=n3(vec3(vW.x*.35,vW.y*1.5+w,vW.z*.35)),b=n3(vW*2.3),c=n3(vW*7.),k=smoothstep(.0,.16,abs(n3(vW*.9)-.5));diffuseColor.rgb*=mix(1.,(.42+.55*a+.3*b+.26*c)*(.76+.24*k),vR);}`);
    };
    sandMat.onBeforeCompile = rockShade(false);
    farMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: .25 });
    farMat.onBeforeCompile = rockShade(true); farMat.customProgramCacheKey = () => 'far';
    initSky(); initWater(); initFall(); initProps(); initCams(); initRoad(); initTracks(); initDust(); initFlags();
  }
  let clk = 0, lite = false;
  function setLite(v, top) { lite = v; LV[0].r = v ? 2 : top ? 4 : 3; LV[1].r = v ? 4 : top ? 7 : 5; if (sun) { const s = v ? 1024 : top ? 4096 : 2048; sun.shadow.mapSize.set(s, s); sun.shadow.radius = top && !v ? 2 : 1.4; if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } }
  // ---- الماي والجليد: سطح واحد فوق الأرض القريبة، والبعيد ملوّن في الأرض نفسها
  function initWater() {
    if (!M.water) return; const o = M.water, N = 128, w = [[1, 2, .9], [2, -1, .7], [3, 2, .45], [-2, 4, .4], [5, 1, .2], [1, -6, .2]], f = (x, y) => w.reduce((a, [i, j, k], n) => a + k * sin((x * i + y * j) / N * 2 * PI + n * 1.7), 0);
    const nm = tex(N, N, c => { const im = c.createImageData(N, N), d = im.data; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = (f(x + 1, y) - f(x - 1, y)) * 1.6, Y = (f(x, y + 1) - f(x, y - 1)) * 1.6, k = 1 / hypot(X, Y, 1), i = (y * N + x) * 4; d[i] = 128 - X * k * 127; d[i + 1] = 128 + Y * k * 127; d[i + 2] = 128 + k * 127; d[i + 3] = 255; } c.putImageData(im, 0, 0); }, { linear: true, repeat: true });
    water = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: o.c, roughness: o.r, metalness: 0, transparent: true, opacity: o.o, normalMap: nm, normalScale: new THREE.Vector2(o.b, o.b), envMapIntensity: 1.1, depthWrite: false })); water.receiveShadow = true; water.frustumCulled = false; water.renderOrder = 2; water.position.y = W; scene.add(water);
  }
  function waterStep(dt) {
    if (!water) return; const n = 2 * LV[0].r + 1, s = n * LV[0].size; if (water.userData.s !== s) { water.userData.s = s; water.geometry.dispose(); water.geometry = new THREE.PlaneGeometry(s, s).rotateX(-PI / 2); const u = water.geometry.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * s / 16, u.getY(i) * s / 16); }
    water.position.x = farBox.value.x - 1 + s / 2; water.position.z = farBox.value.y - 1 + s / 2; if (!M.ice) water.material.normalMap.offset.set(clk * .012 % 1, clk * .009 % 1);
  }
  // الثلج النازل أو الهباب: مربع حول الكاميرا يتكرر، وكله على كرت الشاشة
  function initFall() {
    if (!M.fall) return; const snow = M.fall === 'snow', n = snow ? 1500 : 220, g = new THREE.BufferGeometry(), a = new Float32Array(n * 3).map(() => Math.random()); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    fall = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, o: { value: new THREE.Vector3() }, k: { value: 1 }, lum: { value: 1 } },
      vertexShader: `uniform float t,k;uniform vec3 o;varying float A;void main(){vec3 B=vec3(${snow ? '46.,26.,46.' : '36.,12.,36.'});vec3 q=position*B+vec3(${snow ? '1.6*t+sin(t*.9+position.y*40.)*.5,-3.2*t*(.75+position.x*.5),.5*t+cos(t*.7+position.x*40.)*.5' : 'sin(t*.3+position.y*40.)*1.4,sin(t*.4+position.x*30.)*.7,cos(t*.25+position.z*40.)*1.4'});vec3 p=mod(q-o,B)-B*.5+o;vec4 m=viewMatrix*vec4(p,1.);A=smoothstep(.8,2.5,-m.z)*smoothstep(${snow ? '24.,12.' : '18.,8.'},-m.z);gl_Position=projectionMatrix*m;gl_PointSize=clamp(${snow ? '.085' : '.03'}*k/max(-m.z,.1)*(.6+position.z*.9),1.,${snow ? '26.' : '8.'});}`,
      fragmentShader: `varying float A;uniform float lum;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;gl_FragColor=vec4(vec3(${snow ? '.95,.97,1.' : '.95,.9,.66'})*lum,A*smoothstep(.5,.15,r)*${snow ? '.85' : '.5'});\n#include <colorspace_fragment>\n}` })); fall.frustumCulled = false; fall.renderOrder = 6; scene.add(fall);
  }
  function update(dt, focus, cam, indoor) {
    clk += dt; if (!indoor) { tiles(focus.x, focus.z); props(focus.x, focus.z); } dustStep(dt); falling(dt); skyMesh.position.copy(cam.position); skyMat.uniforms.t.value = clk * .004; waterStep(dt); if (fall) { const u = fall.material.uniforms; fall.visible = !indoor; u.t.value = clk; u.o.value.copy(cam.position); u.k.value = dust.material.uniforms.k.value; u.lum.value = cur === 'night' ? .3 : 1; }
    const q = 76 / 2048 * 8, sx = Math.round(focus.x / q) * q, sy = Math.round(focus.y / q) * q, sz = Math.round(focus.z / q) * q;
    sun.target.position.set(sx, sy, sz); sun.position.copy(sky.sun).multiplyScalar(190).add(sun.target.position); sun.target.updateMatrixWorld();
    SV.copy(sky.sun).transformDirection(cam.matrixWorldInverse); sun.intensity = indoor ? 0 : sunBase; const lum = cur === 'night' ? .12 : cur === 'sunset' ? .8 : cur === 'dawn' ? .62 : 1; track.material.uniforms.lum.value = lum; dust.material.uniforms.lum.value = lum;
    for (const f of flags) { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 1.3; p.setZ(i, sin(x * 2.6 - clk * 7) * .16 * x); } p.needsUpdate = true; }
  }
  // أقرب شي نربط فيه الونش: شجرة أو صخرة قدام السيارة
  function anchor(x, z, fx, fz) { let b = null, m = 38; const t = (X, Y, Z, rk) => { const dx = X - x, dz = Z - z, d = hypot(dx, dz); if (d > 9 && d < m && (dx * fx + dz * fz) / d > .8) { m = d; b = [X, Y, Z, rk]; } }; const e = trees.instanceMatrix.array; for (let i = 0; i < trees.count; i++) t(e[i * 16 + 12], e[i * 16 + 13], e[i * 16 + 14], 0); if (rocky(x, z) > 0) for (const k of rockList) if (k[3] > .8) t(k[0], k[1], k[2], 1); return b; }
  return { M, k: MAPS.k, W, env, bed, init, update, setLite, anchor, solids, fell, trample, keepClear, camNear, extra, surf, rocky, mtPoint, MT, rocks: rockList, get sun() { return sun; }, tiles, props, setTime, TIMES, get time() { return cur; }, get hemi() { return hemi; }, get dust() { return dust; }, height, normal, onRoad, roadX, PEAKS, SHOP, addTrack, puff, grain, tex, rng, clamp, lerp, sstep };
})();
