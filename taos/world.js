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

  // ---- الطعوس المعروفة
  const PEAKS = [
    { name: 'طعس البداية', x: 250, z: 150, H: 28, R: 78, pay: 10000 },
    { name: 'العرقوب', x: -390, z: 330, H: 45, R: 108, pay: 15000 },
    { name: 'أم الرمل', x: 520, z: -430, H: 66, R: 135, pay: 25000 },
    { name: 'طعس الذيب', x: -680, z: -520, H: 104, R: 160, pay: 40000 },
    { name: 'المرعب', x: 900, z: 720, H: 150, R: 200, pay: 80000 },
  ];
  const SHOP = { x: -62, z: 0, x0: -76, x1: -48, z0: -10, z1: 10, h: 7 };
  const roadX = z => 42 * sin(z / 480) + 18 * sin(z / 190 + 0) ;
  const roadH = z => 2.5 * sin(z / 330);

  function dunes(x, z) {
    const wx = x + 26 * noise(x / 210 + 9, z / 210), wz = z + 26 * noise(x / 210, z / 210 + 31);
    const n1 = noise(wx / 250, wz / 170), r1 = 1 - sqrt(n1 * n1 + 0.0012);
    const n2 = noise(wx / 88 + 40, wz / 62), r2 = 1 - sqrt(n2 * n2 + 0.003);
    const m = 0.55 + 0.45 * noise(x / 600 + 5, z / 600 - 8);
    let h = r1 * r1 * 20 * m + r2 * r2 * 3.2 * (0.5 + m * .5) + 9 * noise(x / 520, z / 520 + 3) + 0.35 * noise(x / 17, z / 17);
    let g = 0, add = 0;
    for (const p of PEAKS) { const d2 = ((x - p.x) ** 2 + (z - p.z) ** 2) / (p.R * p.R); if (d2 < 9) { const e = exp(-d2); add += e * p.H; if (e > g) g = e; } }
    return h * (1 - 0.8 * g) + add;
  }
  function height(x, z) {
    const d = abs(x - roadX(z)), ds = hypot(max(abs(x + 52) - 30, 0), max(abs(z) - 20, 0));
    const a = sstep(9, 85, d), b = sstep(2, 55, ds);
    if (a === 0 && b === 1) return roadH(z);
    let h = a > 0 ? lerp(roadH(z), dunes(x, z), a) : roadH(z);
    return b < 1 ? h * b : h;
  }
  const onRoad = (x, z) => abs(x - roadX(z)) < 4.6 || (x > -76 && x < -6 && abs(z) < 12);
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
      for (let i = 0; i < N * N; i++) { const v = 212 + H[i] * 30 + (sp[i] - .5) * 34; d[i * 4] = v; d[i * 4 + 1] = v * .985; d[i * 4 + 2] = v * .96; d[i * 4 + 3] = 255; }
      c.putImageData(im, 0, 0);
    }, { repeat: true });
    return { nm, cm };
  }

  // ---- بلاطات التضاريس
  let scene, sandMat, farMat; const fine = new Map(), coarse = new Map(); const queue = [];
  const C0 = new THREE.Color(0xc07a48), C1 = new THREE.Color(0x9d5a33), C2 = new THREE.Color(0xd39a68), CT = new THREE.Color();
  const idxCache = {};
  function grid(n) { if (idxCache[n]) return idxCache[n]; const a = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i, q = p + n + 1; a.push(p, q, p + 1, p + 1, q, q + 1); } return idxCache[n] = new THREE.BufferAttribute(new Uint16Array(a), 1); }
  function buildTile(ox, oz, size, n, drop, mat, shadow) {
    const s = size / n, w = n + 3, hs = new Float32Array(w * w);
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) hs[j * w + i] = height(ox + (i - 1) * s, oz + (j - 1) * s);
    const V = (n + 1) * (n + 1), pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), col = new Float32Array(V * 3), uv = new Float32Array(V * 2);
    let k = 0, lo = 1e9, hi = -1e9;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) {
      const c = (j + 1) * w + i + 1, h = hs[c], nx = hs[c - 1] - hs[c + 1], nz = hs[c - w] - hs[c + w], ny = 2 * s, l = 1 / hypot(nx, ny, nz);
      const X = ox + i * s, Z = oz + j * s; if (h < lo) lo = h; if (h > hi) hi = h;
      pos[k * 3] = i * s; pos[k * 3 + 1] = h - drop; pos[k * 3 + 2] = j * s; nor[k * 3] = nx * l; nor[k * 3 + 1] = ny * l; nor[k * 3 + 2] = nz * l;
      const sl = 1 - ny * l, cv = (hs[c] * 4 - hs[c - 1] - hs[c + 1] - hs[c - w] - hs[c + w]) / (s * s);
      CT.copy(C0).lerp(C1, clamp(sl * 3.2 + noise(X / 130, Z / 130) * .25, 0, 1)).lerp(C2, clamp(cv * 2.2, 0, .8));
      col[k * 3] = CT.r; col[k * 3 + 1] = CT.g; col[k * 3 + 2] = CT.b; uv[k * 2] = X / 5; uv[k * 2 + 1] = -Z / 5;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(grid(n));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(size / 2, (lo + hi) / 2 - drop, size / 2), hypot(size * .71, (hi - lo) / 2));
    const m = new THREE.Mesh(g, mat); m.position.set(ox, 0, oz); m.receiveShadow = shadow; m.castShadow = shadow; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); return m;
  }
  const LV = [{ m: fine, size: 64, n: 36, r: 3, drop: 0 }, { m: coarse, size: 320, n: 36, r: 5, drop: 2.6 }];
  function tiles(px, pz, all) {
    queue.length = 0;
    LV.forEach((L, li) => {
      const ci = floor(px / L.size), cj = floor(pz / L.size);
      for (const [key, t] of L.m) if (max(abs(t.i - ci), abs(t.j - cj)) > L.r + 1) { scene.remove(t.mesh); t.mesh.geometry.dispose(); L.m.delete(key); }
      for (let j = -L.r; j <= L.r; j++) for (let i = -L.r; i <= L.r; i++) { const a = ci + i, b = cj + j, key = a + ',' + b; if (!L.m.has(key)) queue.push({ L, li, a, b, key, d: hypot(i, j) * (li ? 1.5 : 1) }); }
    });
    queue.sort((a, b) => a.d - b.d); const lim = all ? 1e9 : 2;
    for (let q = 0; q < min(lim, queue.length); q++) { const { L, li, a, b, key } = queue[q]; L.m.set(key, { i: a, j: b, mesh: buildTile(a * L.size, b * L.size, L.size, L.n, L.drop, li ? farMat : sandMat, !li) }); }
  }

  // ---- السما
  const sky = { top: new THREE.Color(), hor: new THREE.Color(), sun: new THREE.Vector3(), glow: new THREE.Color() };
  let skyMesh, skyMat, sun, hemi, sunBase = 1;
  const TIMES = {
    day: { ar: 'نهار', top: 0x7f95ac, hor: 0xdcd5ca, glow: 0xffe9c8, sun: [0.55, 0.50, 0.42], si: 3.1, sc: 0xfff0d8, hi: 1.15, hs: 0xc9d6e6, hg: 0xb07a52, cl: .85, ex: .95 },
    sunset: { ar: 'غروب', top: 0x54658f, hor: 0xf3b583, glow: 0xff9a4a, sun: [0.72, 0.24, 0.5], si: 3.4, sc: 0xffc48a, hi: 1.6, hs: 0xa8a8d0, hg: 0xa0603c, cl: .6, ex: 1 },
    night: { ar: 'ليل', top: 0x070b18, hor: 0x1b2338, glow: 0x6f86b8, sun: [-0.4, 0.55, 0.5], si: .55, sc: 0x9db4e8, hi: .32, hs: 0x5a6c98, hg: 0x3a2c28, cl: .25, ex: 1.15 },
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
    Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 10, far: 420 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = .06;
    hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(sun, sun.target, hemi);
  }
  let cur = 'day';
  function setTime(k, renderer) {
    const T = TIMES[k]; cur = k; sky.top.set(T.top); sky.hor.set(T.hor); sky.glow.set(T.glow); sky.sun.set(...T.sun).normalize(); skyMat.uniforms.cl.value = T.cl; skyMat.uniforms.stars.value = k === 'night' ? 1 : 0;
    sun.color.set(T.sc); sunBase = sun.intensity = T.si; hemi.intensity = T.hi; hemi.color.set(T.hs); hemi.groundColor.set(T.hg); renderer.toneMappingExposure = T.ex;
    scene.fog.color.set(T.hor); scene.fog.density = k === 'night' ? .0021 : .00135;
    // خريطة انعكاس بسيطة للصبغ والجام
    const s2 = new THREE.Scene(), m = skyMat.clone(); m.uniforms.top.value = sky.top; m.uniforms.hor.value = sky.hor; m.uniforms.glow.value = sky.glow; m.uniforms.sun.value = sky.sun;
    s2.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), m)); const g = new THREE.Mesh(new THREE.CircleGeometry(49, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(T.hg).multiplyScalar(k === 'night' ? .25 : .9) })); g.rotation.x = -PI / 2; g.position.y = -2; s2.add(g);
    const pm = new THREE.PMREMGenerator(renderer); const old = scene.environment; scene.environment = pm.fromScene(s2, .02).texture; pm.dispose(); if (old) old.dispose();
  }

  // ---- الشجر والحشايش
  let bushes, trees, poles, lastCell = ''; const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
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
  const NB = 520, NT = 90, NP = 44; let wires, signs = [];
  function initProps() {
    const mk = (k, g, n) => {
      const mt = new THREE.MeshLambertMaterial({ map: plantTex(k), alphaTest: .35, side: THREE.DoubleSide });
      mt.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb/=max(diffuseColor.a,.2);').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); };
      const m = new THREE.InstancedMesh(g, mt, n); m.castShadow = true; m.frustumCulled = false; scene.add(m); return m; };
    bushes = mk('bush', crossGeo(2.4, 1.3), NB); trees = mk('tree', crossGeo(6, 5.4), NT);
    const pm = new THREE.MeshLambertMaterial({ color: 0x5b4a3c }), pg = Car3D.merge([new THREE.CylinderGeometry(.1, .15, 9, 7).translate(0, 4.5, 0), new THREE.BoxGeometry(2.4, .12, .12).translate(0, 8.5, 0)]);
    poles = new THREE.InstancedMesh(pg, pm, NP); poles.castShadow = true; poles.frustumCulled = false; scene.add(poles);
    wires = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 2 * 8 * 6), 3)), new THREE.LineBasicMaterial({ color: 0x3a342f })); wires.frustumCulled = false; scene.add(wires);
  }
  const hash = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function props(px, pz) {
    const S = 34, ci = floor(px / S), cj = floor(pz / S), key = ci + ',' + cj; if (key === lastCell) return; lastCell = key;
    let b = 0, t = 0; const R = 10;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const a = ci + i, c = cj + j, cnt = floor(hash(a, c, 1) * 3.2 * (noise(a / 7, c / 7) * .5 + .7));
      for (let k = 0; k < cnt && b < NB; k++) {
        const x = (a + hash(a, c, k * 5 + 2)) * S, z = (c + hash(a, c, k * 5 + 3)) * S; if (abs(x - roadX(z)) < 10 || (abs(x + 50) < 50 && abs(z) < 24)) continue;
        const big = hash(a, c, k * 5 + 4), s = .55 + big * 1.1; Q.setFromAxisAngle(UP, big * 30); const y = height(x, z);
        if (big > .87 && t < NT) trees.setMatrixAt(t++, M4.compose(V1.set(x, y, z), Q, V2.setScalar(.6 + hash(a, c, k + 77) * .6))); else bushes.setMatrixAt(b++, M4.compose(V1.set(x, y, z), Q, V2.set(s, s * (.7 + .5 * hash(a, c, k + 50)), s)));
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
    poles.instanceMatrix.needsUpdate = true; wp.needsUpdate = true; roadUpdate(pz);
    for (let k = 0; k < signs.length; k++) { const zi = floor(pz / 700) + k - 1, z = zi * 700 + 180, x = roadX(z) - 9; signs[k].position.set(x, height(x, z), z); }
  }

  // ---- الشارع
  let road, roadI = null; const RN = 260, RS = 6;
  function initRoad() {
    const t = tex(256, 512, (c, w, h) => {
      const r = rng(3); c.fillStyle = '#54504d'; c.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { const v = 50 + r() * 70; c.fillStyle = `rgba(${v + 8},${v + 3},${v},.35)`; c.fillRect(r() * w, r() * h, 1.6, 1.6); }
      c.fillStyle = 'rgba(40,37,35,.35)'; for (const x of [62, 104, 150, 192]) c.fillRect(x - 9, 0, 18, h);
      c.fillStyle = '#d9d4c8'; c.fillRect(126, 0, 5, h * .42); c.fillStyle = '#d9b44c'; c.fillRect(22, 0, 5, h); c.fillRect(229, 0, 5, h);
      for (let i = 0; i < 900; i++) { const e = r() * r() * 40, L = r() < .5; c.fillStyle = `rgba(186,128,84,${.12 + r() * .25})`; c.beginPath(); c.ellipse(L ? e : w - e, r() * h, 5 + r() * 9, 9 + r() * 20, 0, 0, 7); c.fill(); }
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
    signs = [sg([['ليوا', '120'], ['العين', '90']]), sg([['الورشة', '1'], ['الطعوس', '3']]), sg([['ليوا', '118'], ['العين', '92']])];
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
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide, uniforms: { lum: { value: 1 } },
      vertexShader: 'attribute float a;varying float A;varying vec2 U;varying float D;void main(){A=a;U=uv;vec4 m=modelViewMatrix*vec4(position,1.);D=-m.z;gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying float A;varying vec2 U;varying float D;uniform float lum;void main(){float e=abs(U.x-.5)*2.;float rut=smoothstep(.78,.5,e);float lip=smoothstep(1.,.86,e)*smoothstep(.66,.84,e);float tr=.75+.25*step(.5,fract(U.y*5.+abs(U.x-.5)*1.5));float al=(rut*.42*tr+lip*.28)*A*smoothstep(190.,60.,D);vec3 c=mix(vec3(.17,.075,.035),vec3(.72,.42,.25),lip/(lip+rut+.001));gl_FragColor=vec4(c*lum,al);}' })); track.frustumCulled = false; track.renderOrder = 1; scene.add(track);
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
  const DN = 700; let dust, dH = 0; const dv = new Float32Array(DN * 3), dl = new Float32Array(DN), dm = new Float32Array(DN), ds = new Float32Array(DN);
  function initDust() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DN * 3), 3)); g.setAttribute('s', new THREE.BufferAttribute(new Float32Array(DN), 1)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(DN), 1));
    dust = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color(0xdcae84) }, k: { value: 800 }, lum: { value: 1 } },
      vertexShader: 'attribute float s;attribute float a;varying float A;uniform float k;void main(){vec4 m=modelViewMatrix*vec4(position,1.);A=a*smoothstep(.6,3.5,-m.z);gl_Position=projectionMatrix*m;gl_PointSize=min(s*k/max(-m.z,.1),420.);}',
      fragmentShader: 'varying float A;uniform vec3 c;uniform float lum;void main(){vec2 p=gl_PointCoord-.5;float r=length(p)*2.;float f=smoothstep(1.,.05,r);gl_FragColor=vec4(c*lum*(1.05-p.y*.5),f*A);if(gl_FragColor.a<.003)discard;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); dust.frustumCulled = false; dust.renderOrder = 5; scene.add(dust);
  }
  function puff(x, y, z, vx, vy, vz, size, life, al) { const i = dH; dH = (dH + 1) % DN; dust.geometry.attributes.position.setXYZ(i, x, y, z); dv.set([vx, vy, vz], i * 3); dl[i] = dm[i] = life; ds[i] = size; dust.geometry.attributes.a.array[i] = al; dv[i * 3] += (Math.random() - .5); dust.userData[i] = al; }
  function dustStep(dt) {
    const p = dust.geometry.attributes.position, s = dust.geometry.attributes.s, a = dust.geometry.attributes.a;
    for (let i = 0; i < DN; i++) { if (dl[i] <= 0) { a.array[i] = 0; continue; } dl[i] -= dt; const t = 1 - dl[i] / dm[i], j = i * 3; dv[j + 1] -= 3.2 * dt * (1 - t); dv[j] *= 1 - 1.3 * dt; dv[j + 2] *= 1 - 1.3 * dt; p.array[j] += (dv[j] + 1.1) * dt; p.array[j + 1] += dv[j + 1] * dt; p.array[j + 2] += dv[j + 2] * dt; s.array[i] = ds[i] * (.5 + t * 2.2); a.array[i] = dust.userData[i] * (1 - t) * min(1, t * 9); }
    p.needsUpdate = s.needsUpdate = a.needsUpdate = true;
  }

  // ---- بيارق فوق الطعوس
  const flags = [];
  function initFlags() {
    const pole = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: .5 }), cloth = new THREE.MeshStandardMaterial({ color: 0xc8202c, side: THREE.DoubleSide, roughness: .9 });
    for (const p of PEAKS) { p.y = height(p.x, p.z); const G = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, 7, 8), pole), b = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5, 12, 1), cloth); a.position.y = 3.3; b.position.set(1.35, 5.9, 0); a.castShadow = b.castShadow = true; G.add(a, b); G.position.set(p.x, p.y, p.z); scene.add(G); flags.push(b); }
  }

  function init(sc) {
    scene = sc; scene.fog = new THREE.FogExp2(0xffffff, .0014); const { nm, cm } = sandMaps();
    sandMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: cm, normalMap: nm, normalScale: new THREE.Vector2(.75, .75), roughness: 1, metalness: 0, envMapIntensity: .25 });
    farMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: .25 });
    initSky(); initProps(); initRoad(); initTracks(); initDust(); initFlags();
  }
  let clk = 0;
  function update(dt, focus, cam, indoor) {
    clk += dt; if (!indoor) { tiles(focus.x, focus.z); props(focus.x, focus.z); } dustStep(dt); skyMesh.position.copy(cam.position); skyMat.uniforms.t.value = clk * .004;
    const q = 96 / 2048 * 8, sx = Math.round(focus.x / q) * q, sy = Math.round(focus.y / q) * q, sz = Math.round(focus.z / q) * q;
    sun.target.position.set(sx, sy, sz); sun.position.copy(sky.sun).multiplyScalar(190).add(sun.target.position); sun.target.updateMatrixWorld();
    sun.intensity = indoor ? 0 : sunBase; const lum = cur === 'night' ? .12 : cur === 'sunset' ? .85 : 1; track.material.uniforms.lum.value = lum; dust.material.uniforms.lum.value = lum;
    for (const f of flags) { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 1.3; p.setZ(i, sin(x * 2.6 - clk * 7) * .16 * x); } p.needsUpdate = true; }
  }
  return { init, update, tiles, props, setTime, TIMES, get time() { return cur; }, get hemi() { return hemi; }, get dust() { return dust; }, height, normal, onRoad, roadX, PEAKS, SHOP, addTrack, puff, tex, rng, clamp, lerp, sstep };
})();
