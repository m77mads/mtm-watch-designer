// One watch built from a row of watches.js: rectangular, round, square, octagonal or hexagonal.
// Front faces +z, 12 o'clock is +y. Proportions follow the product photos; the units are arbitrary, not a specification.
// The movement and case back are not in the photos: they are illustrative.
import * as THREE from 'three';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
import {rng} from 'teardown-kit/util.js';

export const PARTS = [
  {key: 'glass', name: 'الزجاج'},
  {key: 'hands', name: 'العقارب'},
  {key: 'dial', name: 'المينا'},
  {key: 'movement', name: 'الماكينة'},
  {key: 'case', name: 'العلبة'},
  {key: 'back', name: 'الظهر'},
  {key: 'strap', name: 'السير'},
];

// dial and case outline of each non-rectangular shape, inset by k. Strap: width at the case, at the end, and where it starts.
const poly = (pts, r, Cls = THREE.Shape) => {
  const s = new Cls(), n = pts.length;
  pts.forEach((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    s[i ? 'lineTo' : 'moveTo'](p[0] + ((a[0] - p[0]) / la) * r, p[1] + ((a[1] - p[1]) / la) * r);
    s.quadraticCurveTo(p[0], p[1], p[0] + ((b[0] - p[0]) / lb) * r, p[1] + ((b[1] - p[1]) / lb) * r);
  });
  s.closePath();
  return s;
};
const circle = (r, Cls = THREE.Shape) => new Cls().absarc(0, 0, r, 0, Math.PI * 2);
const cushion = (w, h, Cls = THREE.Shape) => {
  const p = [];
  for (let i = 0; i < 128; i++) { const a = (i / 128) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), f = (v) => Math.sign(v) * Math.abs(v) ** 0.5; p.push(new THREE.Vector2((f(c) * w) / 2, (f(s) * h) / 2)); }
  return new Cls(p);
};
const hex = (R, r, Cls) => poly([0, 1, 2, 3, 4, 5].map((i) => [R * Math.cos((i * Math.PI) / 3), R * Math.sin((i * Math.PI) / 3)]), r, Cls);
const oct = (w, h, c, r, Cls) => poly([[w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c], [-w + c, -h], [w - c, -h]], r, Cls);
const SPEC = {
  round: {dial: (k, C) => circle(14.6 - k, C), dw: 29.2, dh: 29.2, outer: (k, C) => circle(17.7 - k, C), crownX: 17.1, lug: 9.6, strap: [18.4, 14.8, 17.4], hand: 1.28},
  square: {dial: (k, C) => cushion(28 - 2 * k, 29.8 - 2 * k, C), dw: 28, dh: 29.8, outer: (k, C) => cushion(35.6 - 2 * k, 36.6 - 2 * k, C), crownX: 17.2, lug: 9.2, strap: [17.6, 14.6, 17.6], hand: 1.2},
  octagon: {dial: (k, C) => circle(14.6 - k, C), dw: 29.2, dh: 29.2, outer: (k, C) => oct(18.4 - k, 18.8 - k, 8.6 - k * 0.6, 1.2, C), crownX: 17.8, strap: [21.4, 14.8, 19.2], hand: 1.24},
  hexagon: {dial: (k, C) => hex(16.8 - k * 1.155, 1.2, C), dw: 33.6, dh: 33.6, outer: (k, C) => hex(21.2 - k * 1.155, 1.6, C), crownX: 19.6, lug: 9.4, strap: [18, 14.6, 17.6], hand: 1.16},
};

const rr = (w, h, r, Cls = THREE.Shape) => {
  const s = new Cls(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
};
// solid between z0 and z1 whose outline stays inside the drawn shape
const slab = (shape, z0, z1, bevel = 0.2, seg = 4, curve = 16) => {
  const g = new THREE.ExtrudeGeometry(shape, {depth: z1 - z0 - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: curve});
  g.translate(0, 0, z0 + bevel);
  return toCreasedNormals(g, 0.7);
};
const gearShape = (r, teeth, depth, hole = 0) => {
  const s = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    [[0, r - depth], [0.22, r - depth], [0.36, r], [0.64, r], [0.78, r - depth]].forEach(([k, q], j) => {
      const a = ((i + k) / teeth) * Math.PI * 2;
      s[i || j ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
    });
  }
  if (hole) s.holes.push(new THREE.Path().absarc(0, 0, hole, 0, Math.PI * 2, true));
  return s;
};
const canvas = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d', {willReadFrequently: true}), w, h);
  return c;
};
const tex = (c, srgb) => {
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const planarUV = (g, w, h) => {
  const p = g.attributes.position, u = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { u[2 * i] = p.getX(i) / w + 0.5; u[2 * i + 1] = p.getY(i) / h + 0.5; }
  g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
  return g;
};

// leather height map, tileable: fine pebbles, or the large scales of a crocodile print
const leather = (croc) => canvas(512, 512, (c, W, H) => {
  const r = rng(7), n = 900, P = [];
  if (croc) for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) P.push([((x + (y % 2) / 2 + 0.5 + (r() - 0.5) * 0.22) * 128) % W, ((y + 0.5 + (r() - 0.5) * 0.2) * 64) % H]);
  else for (let i = 0; i < n; i++) P.push([r() * W, r() * H]);
  const G = croc ? 4 : 16, cell = W / G, grid = Array.from({length: G * G}, () => []);
  P.forEach((p) => grid[Math.floor(p[1] / cell) * G + Math.floor(p[0] / cell)].push(p));
  const im = c.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let a = 1e9, b = 1e9;
    const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      for (const p of grid[((gy + j + G) % G) * G + ((gx + i + G) % G)]) {
        let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y);
        dx = Math.min(dx, W - dx); dy = Math.min(dy, H - dy);
        const d = croc ? Math.hypot(dx * 0.62, dy * 1.25) : Math.hypot(dx, dy);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
    }
    const v = 255 * Math.min(1, (b - a) / (croc ? 13 : 7)) ** 0.5, k = 4 * (y * W + x);
    im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255;
  }
  c.putImageData(im, 0, 0);
});

// colour + normal maps of the brushed back, with the name cut into it when there is one
const engraving = (name, W, H) => {
  const r = rng(11);
  const text = canvas(W, H, (c) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff'; c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    if (!name) return;
    let px = 600;
    c.font = `700 ${px}px "Amiri"`;
    px = Math.min(px, (px * W * 0.62) / c.measureText(name).width);
    c.font = `700 ${px}px "Amiri"`;
    const m = c.measureText(name);
    c.fillText(name, W / 2 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, H / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  });
  const soft = canvas(W, H, (c) => { c.filter = 'blur(3px)'; c.drawImage(text, 0, 0); });
  const a = soft.getContext('2d').getImageData(0, 0, W, H).data;
  const line = Float32Array.from({length: H}, () => r());
  const nrm = canvas(W, H, (c) => {
    const im = c.createImageData(W, H);
    const h = (x, y) => a[4 * (Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x)))] / 255;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      // the cut goes down, so the wall leans toward the letter
      const dx = (h(x + 1, y) - h(x - 1, y)) * 5, dy = -(h(x, y + 1) - h(x, y - 1)) * 5 + (line[y] - 0.5) * 0.1;
      const l = 1 / Math.hypot(dx, dy, 1), k = 4 * (y * W + x);
      im.data[k] = 127.5 + 127.5 * dx * l; im.data[k + 1] = 127.5 + 127.5 * dy * l; im.data[k + 2] = 127.5 + 127.5 * l; im.data[k + 3] = 255;
    }
    c.putImageData(im, 0, 0);
  });
  const col = canvas(W, H, (c) => {
    const im = c.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = 4 * (y * W + x), v = (205 + line[y] * 14) * (1 - 0.86 * (a[k] / 255));
      im.data[k] = v; im.data[k + 1] = v; im.data[k + 2] = v * 1.01; im.data[k + 3] = 255;
    }
    c.putImageData(im, 0, 0);
  });
  return {map: tex(col, true), normalMap: tex(nrm)};
};

const image = new THREE.TextureLoader();
const cache = new Map();
const once = (k, fn) => { if (!cache.has(k)) cache.set(k, fn()); return cache.get(k); };

export const LEATHER = {black: 0x101012, brown: 0x4a2415};
const METAL = {steel: [0xd9dadc, 0.13], gold: [0xe2b25e, 0.14], goldSatin: [0xd3a055, 0.3], bronze: [0xb98448, 0.32], brushed: [0xc6c8cb, 0.32]};
const HAND = {black: [0x1b1b1f, 0.4, 0.4], blue: [0x17305e, 0.75, 0.3], gold: [0xe3b767, 1, 0.24], bronze: [0xd8a878, 1, 0.3], steel: [0xdcdde0, 1, 0.2]};

export async function buildWatch(w, {dialUrl, name, strap}) {
  const S = SPEC[w.shape], metal = (o = {}) => new THREE.MeshPhysicalMaterial({color: METAL[w.metal][0], metalness: 1, roughness: METAL[w.metal][1], ...o});
  const M = {
    body: metal(), polished: metal({roughness: 0.13}), bodySatin: metal({roughness: 0.36}),
    hands: new THREE.MeshPhysicalMaterial({color: HAND[w.handColor][0], metalness: HAND[w.handColor][1], roughness: HAND[w.handColor][2], clearcoat: 0.5, clearcoatRoughness: 0.15}),
    lume: new THREE.MeshPhysicalMaterial({color: 0xe9e8dd, roughness: 0.6}),
    steel: new THREE.MeshPhysicalMaterial({color: 0xd9dadc, metalness: 1, roughness: 0.13}),
    satin: new THREE.MeshPhysicalMaterial({color: 0xc4c6c9, metalness: 1, roughness: 0.36}),
    plate: new THREE.MeshPhysicalMaterial({color: 0xb9babd, metalness: 1, roughness: 0.42}),
    brass: new THREE.MeshPhysicalMaterial({color: 0xd9ac58, metalness: 1, roughness: 0.27}),
    copper: new THREE.MeshPhysicalMaterial({color: 0xc9683a, metalness: 1, roughness: 0.35}),
    black: new THREE.MeshPhysicalMaterial({color: 0x1b1b1f, metalness: 0.4, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.15}),
    plastic: new THREE.MeshPhysicalMaterial({color: 0x24262a, roughness: 0.55}),
    pcb: new THREE.MeshPhysicalMaterial({color: 0x0f5137, roughness: 0.45, clearcoat: 0.4}),
    jewel: new THREE.MeshPhysicalMaterial({color: 0xb0123a, roughness: 0.1, clearcoat: 1}),
    dark: new THREE.MeshStandardMaterial({color: 0x050505, roughness: 0.9}),
    // clear glass adds only its reflections to what is behind it, so the dial stays sharp
    glass: new THREE.MeshPhysicalMaterial({color: 0x000000, roughness: 0.02, ior: 1.6, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, envMapIntensity: 1, specularIntensity: 0.7}),
  };
  const grain = once(`grain${!!w.croc}`, () => tex(leather(w.croc)));
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  M.leather = new THREE.MeshPhysicalMaterial({color: LEATHER[strap] ?? LEATHER.black, roughness: w.croc ? 0.36 : 0.52, bumpMap: grain, bumpScale: w.croc ? 1.6 : 0.8, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x55565c)});
  M.thread = new THREE.MeshStandardMaterial({color: w.thread ?? (strap === 'brown' ? 0x5d3018 : 0x2a2a2d), roughness: 0.8});

  const root = new THREE.Group(), g = {};
  PARTS.forEach((p, i) => { g[p.key] = new THREE.Group(); g[p.key].userData.part = i; root.add(g[p.key]); });
  const add = (parent, geo, mat, pos, rot) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    if (pos) m.position.set(...pos);
    if (rot) m.rotation.set(...rot);
    parent.add(m);
    return m;
  };
  const cyl = (r, h, seg = 48) => new THREE.CylinderGeometry(r, r, h, seg).rotateX(Math.PI / 2);
  // round disc with softened edges, lying on z0..z1
  const disc = (r, z0, z1, b = 0.12) => slab(new THREE.Shape().absarc(0, 0, r, 0, Math.PI * 2), z0, z1, b, 3, 40);
  const screw = (parent, x, y, z, r, dir = 1, a = 0.6) => {
    const s = new THREE.Group();
    add(s, disc(r, 0, 0.32, 0.1), M.steel);
    add(s, new THREE.BoxGeometry(r * 1.7, r * 0.26, 0.05), M.dark, [0, 0, 0.31], [0, 0, a]);
    s.position.set(x, y, z);
    if (dir < 0) s.rotation.y = Math.PI;
    parent.add(s);
  };

  // glass
  add(g.glass, slab(S ? S.dial(-0.05) : rr(19.3, 23.5, 0.7), 1.95, 2.85, 0.26, 5), M.glass).castShadow = false;

  // hands, set as on the product photos: ten past ten
  const HS = {
    leaf: (len, w0) => {
      const s = new THREE.Shape();
      s.moveTo(-w0 * 0.26, 0); s.lineTo(-w0 * 0.32, len * 0.2); s.quadraticCurveTo(-w0 * 0.62, len * 0.6, -w0 * 0.42, len * 0.8);
      s.lineTo(0, len); s.lineTo(w0 * 0.42, len * 0.8); s.quadraticCurveTo(w0 * 0.62, len * 0.6, w0 * 0.32, len * 0.2); s.lineTo(w0 * 0.26, 0);
      return s;
    },
    dauphine: (len, w0) => new THREE.Shape([[0, len], [-w0 * 0.72, len * 0.08], [-w0 * 0.2, -len * 0.2], [w0 * 0.2, -len * 0.2], [w0 * 0.72, len * 0.08]].map((p) => new THREE.Vector2(...p))),
    baton: (len, w0) => new THREE.Shape([[-w0 * 0.42, -len * 0.24], [w0 * 0.42, -len * 0.24], [w0 * 0.42, len], [-w0 * 0.42, len]].map((p) => new THREE.Vector2(...p))),
    sword: (len, w0) => new THREE.Shape([[-w0 * 0.46, -len * 0.24], [w0 * 0.46, -len * 0.24], [w0 * 0.46, len * 0.93], [0, len], [-w0 * 0.46, len * 0.93]].map((p) => new THREE.Vector2(...p))),
    skeleton: (len, w0) => {
      const o = [[0, len], [-w0 * 0.7, len * 0.32], [-w0 * 0.24, 0], [w0 * 0.24, 0], [w0 * 0.7, len * 0.32]], s = new THREE.Shape(o.map((p) => new THREE.Vector2(...p)));
      s.holes.push(new THREE.Path([[0, len * 0.84], [w0 * 0.38, len * 0.34], [0, len * 0.12], [-w0 * 0.38, len * 0.34]].map((p) => new THREE.Vector2(...p))));
      return s;
    },
  };
  const HK = S ? S.hand : 1;
  const hand = (len, w0, z, a) => {
    const o = new THREE.Group();
    add(o, slab(HS[w.hands](len, w0), z, z + 0.16, 0.05, 2), M.hands);
    if (w.hands === 'sword') add(o, slab(rr(w0 * 0.4, len * 0.62, 0.1), z + 0.12, z + 0.18, 0.02, 1), M.lume, [0, len * 0.58, 0]);
    o.rotation.z = a; g.hands.add(o);
  };
  hand(5.9 * HK, 0.95 * HK, 1.22, (55 * Math.PI) / 180);
  hand(8.7 * HK, 0.9 * HK, 1.5, -Math.PI / 3);
  add(g.hands, disc(0.95, 1.12, 1.46), M.hands);
  add(g.hands, disc(0.82, 1.46, 1.74), M.hands);
  if (w.seconds) {
    const s = add(g.hands, slab(new THREE.Shape([[-0.13, -2.9 * HK], [0.13, -2.9 * HK], [0.05, 9.6 * HK], [-0.05, 9.6 * HK]].map((p) => new THREE.Vector2(...p))), 1.7, 1.78, 0.02, 1), M.hands);
    s.rotation.z = (-205 * Math.PI) / 180;
  }
  add(g.hands, disc(0.5, 1.7, 1.86, 0.05), M.hands);
  add(g.hands, disc(0.22, 1.84, 1.9, 0.02), M.steel);

  // dial, printed with the artwork taken from the photo
  const img = await once(dialUrl, () => image.loadAsync(dialUrl));
  img.colorSpace = THREE.SRGBColorSpace; img.anisotropy = 8;
  const DW = S ? S.dw : 19.2, DH = S ? S.dh : 23.4;
  add(g.dial, slab(S ? S.dial(0) : rr(DW, DH, 0.5), 0.5, 0.88, 0.05, 2), M.satin);
  add(g.dial, planarUV(new THREE.ShapeGeometry(S ? S.dial(0.05) : rr(DW - 0.1, DH - 0.1, 0.45), 48), DW, DH), new THREE.MeshPhysicalMaterial({map: img, color: 0xe6e6e6, roughness: 0.62, specularIntensity: 0.35, clearcoat: 0.06, clearcoatRoughness: 0.3, envMapIntensity: 0.4}), [0, 0, 0.9]).castShadow = false;
  add(g.dial, new THREE.RingGeometry(0.34, 0.46, 40), M.steel, [0, 0, 0.93]);
  add(g.dial, new THREE.CircleGeometry(0.34, 32), M.dark, [0, 0, 0.92]);

  // quartz movement (illustrative): holder, plate, cell, coil, circuit, wheels
  const mv = g.movement;
  const holder = S ? S.dial(0.3) : rr(18.8, 22.8, 0.8);
  holder.holes.push(rr(15.4, 18.4, 3, THREE.Path));
  add(mv, slab(holder, -1.5, 0.2, 0.15, 3), M.plastic);
  add(mv, slab(rr(15.2, 18.2, 2.9), -1.7, -0.35, 0.15, 3), M.plate);
  const cell = add(mv, disc(4.1, -1.9, 0.18, 0.28), M.steel, [2.6, 4.7, 0]);
  add(mv, disc(3.2, 0.1, 0.26, 0.06), M.satin, [cell.position.x, cell.position.y, 0]);
  const clip = rr(2.2, 5.4, 0.5);
  add(mv, slab(clip, 0.2, 0.36, 0.05, 2), M.brass, [6.0, 5.4, 0], [0, 0, 0.35]);
  const prof = [[0, -3.7]];
  for (let i = 0; i <= 74; i++) prof.push([0.95 + 0.055 * (i % 2), -3.7 + i * 0.1]);
  prof.push([0, 3.7]);
  add(mv, toCreasedNormals(new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(...p)), 28), 1), M.copper, [1.6, -6.7, -0.6], [0, 0, Math.PI / 2]);
  for (const x of [-2.6, 5.8]) add(mv, slab(rr(1.1, 2.6, 0.25), -0.4, 0.5, 0.1, 2), M.plastic, [x, -6.7, 0]);
  add(mv, slab(rr(3.6, 10.2, 0.6), -0.4, -0.08, 0.05, 2), M.pcb, [-5.1, 1.2, 0]);
  add(mv, disc(1.05, -0.12, 0.3, 0.2), M.black, [-5.1, 3.2, 0]);
  for (let i = 0; i < 5; i++) add(mv, new THREE.BoxGeometry(1.9, 0.3, 0.06), M.brass, [-5.1, 0.9 - i * 0.75, -0.06]);
  add(mv, slab(rr(0.95, 2.9, 0.4), -0.1, 0.45, 0.12, 3), M.steel, [-4.1, 5.1, 0], [0, 0, 0.5]);
  const wheel = (r, teeth, x, y, z, hole) => add(mv, slab(gearShape(r, teeth, 0.24, hole), z, z + 0.2, 0.03, 1, 24), M.brass, [x, y, 0]);
  wheel(2.0, 34, 0, 0, 0.02, 0.4);
  wheel(1.45, 26, 1.6, -2.9, -0.25, 0.3);
  wheel(1.2, 20, -1.9, -2.7, -0.2, 0.3);
  add(mv, disc(0.3, -0.3, 0.46, 0.06), M.steel);
  for (const [x, y] of [[1.6, -2.9], [-1.9, -2.7]]) { add(mv, disc(0.5, -0.1, 0.12, 0.08), M.satin, [x, y, 0]); add(mv, disc(0.24, 0.05, 0.18, 0.05), M.jewel, [x, y, 0]); }
  for (const [x, y, a] of [[-5.6, -5.6, 0.4], [5.9, -3.6, 1.3], [-1.9, 7.4, 2.2], [6.3, -0.4, 0.2]]) screw(mv, x, y, -0.4, 0.72, 1, a);

  const crownX = S ? S.crownX : 13.1;
  if (!S) {
    // case: bezel frame between two full-length polished flanks, ribbed crown at 3
    const fr = rr(21, 28.6, 0.5);
    fr.holes.push(rr(19.4, 23.6, 0.7, THREE.Path));
    add(g.case, slab(fr, -2.5, 2.55, 0.34, 6), M.body);
    const p = new THREE.Shape();
    p.moveTo(-13, -2.3); p.lineTo(-16, -3.1); p.quadraticCurveTo(-17.6, -3.5, -17.5, -1.7); p.quadraticCurveTo(-17.3, 1.7, -14.3, 2.35);
    p.quadraticCurveTo(0, 3.5, 14.3, 2.35); p.quadraticCurveTo(17.3, 1.7, 17.5, -1.7); p.quadraticCurveTo(17.6, -3.5, 16, -3.1); p.lineTo(13, -2.3);
    const flank = new THREE.ExtrudeGeometry(p, {depth: 1.1, bevelSize: 0.85, bevelThickness: 0.85, bevelOffset: -0.85, bevelSegments: 10, curveSegments: 40});
    flank.translate(0, 0, 0.85);
    flank.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
    const fg = toCreasedNormals(flank, 0.8);
    add(g.case, fg, M.body, [10.1, 0, 0]);
    add(g.case, fg, M.body, [-12.9, 0, 0]);
  } else {
    const ring = (outer, z0, z1, bevel, mat, seg = 6) => { outer.holes.push(S.dial(-0.12, THREE.Path)); return add(g.case, slab(outer, z0, z1, bevel, seg, 64), mat); };
    if (w.shape === 'round') {
      ring(circle(17.7), -2.5, 1.5, 0.7, M.body);
      // domed bezel, polished on every finish
      const p = [[14.72, 0.9], [14.72, 2.5], [14.95, 2.92], [15.4, 3.02], [16.1, 2.8], [16.7, 2.2], [17, 1.4], [17, 0.9]].map((q) => new THREE.Vector2(...q));
      add(g.case, toCreasedNormals(new THREE.LatheGeometry(new THREE.SplineCurve(p).getPoints(40), 128).rotateX(Math.PI / 2), 0.6), M.polished).material.side = THREE.DoubleSide;
    } else if (w.shape === 'square') {
      ring(S.outer(0), -2.5, 2.0, 1.1, M.body, 8);
      ring(S.outer(1.9), 1.2, 2.92, 0.5, M.polished);
    } else {
      ring(S.outer(0), -2.5, 1.7, 0.75, M.polished, 3);
      ring(S.outer(1.1), 0.8, 2.7, 0.32, M.body, 3);
      if (w.shape === 'octagon') { const c = circle(15.5); ring(c, 1.5, 2.95, 0.2, M.polished); }
    }
    // four lugs, turned down toward the wrist
    if (S.lug) {
      const p = new THREE.Shape();
      const y0 = w.shape === 'round' ? 13.2 : 15.7;
      p.moveTo(y0, -2.4); p.lineTo(y0, 1.2); p.quadraticCurveTo(17, 1.1, 19, -0.6); p.quadraticCurveTo(21.2, -2.6, 20.9, -4.1); p.quadraticCurveTo(20.2, -4.7, 18.8, -3.9); p.quadraticCurveTo(17, -2.4, y0, -2.4);
      const lug = new THREE.ExtrudeGeometry(p, {depth: 1.5, bevelSize: 0.4, bevelThickness: 0.5, bevelOffset: -0.4, bevelSegments: 5, curveSegments: 24});
      lug.translate(0, 0, 0.5).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
      const lg = toCreasedNormals(lug, 0.8);
      for (const x of [S.lug, -S.lug - 2.5]) for (const f of [0, Math.PI]) {
        const o = new THREE.Group(); add(o, lg, M.body, [f ? -x - 2.5 : x, 0, 0]); o.rotation.z = f; g.case.add(o);
      }
    }
  }
  const toX = [0, Math.PI / 2, 0];
  add(g.case, cyl(1.0, 1.4), M.bodySatin, [crownX, 0, 0], toX);
  add(g.case, slab(w.crown === 'hex' ? hex(2.3, 0.3) : gearShape(1.95, 22, 0.24), 0, 2.1, 0.22, 4, 8), M.polished, [crownX + 0.25, 0, 0], toX);
  if (w.crown === 'cabochon') add(g.case, new THREE.SphereGeometry(1.25, 32, 20), new THREE.MeshPhysicalMaterial({color: 0x101a3a, roughness: 0.08, clearcoat: 1}), [crownX + 2.3, 0, 0]);
  else add(g.case, disc(1.45, 2.0, 2.3, 0.14), M.polished, [crownX + 0.25, 0, 0], toX);

  // back, with the name when the product offers engraving
  const BW = S ? 2 * Math.max(S.dw / 2 + 2.6, 17) : 19.8, BH = S ? BW : 27.2;
  add(g.back, slab(S ? S.outer(1) : rr(BW, BH, 1.2), -3.35, -2.52, 0.25, 5, 64), M.polished);
  const label = w.engrave ? name : '', key = `${label}|${!!S}`;
  if (cache.get('eng')?.key !== key) { const o = cache.get('eng'); o?.maps.map.dispose(); o?.maps.normalMap.dispose(); cache.set('eng', {key, maps: engraving(label, S ? 1408 : 1024, 1408)}); }
  const face = planarUV(new THREE.ShapeGeometry(S ? S.outer(1.35) : rr(BW - 0.5, BH - 0.5, 1), 64), S ? 38 : BW, S ? 38 : BH).rotateY(Math.PI);
  add(g.back, face, new THREE.MeshPhysicalMaterial({...cache.get('eng').maps, color: w.metal === 'steel' || w.metal === 'brushed' ? 0xffffff : M.body.color, metalness: 1, roughness: 0.34, normalScale: new THREE.Vector2(1, 1)}), [0, 0, -3.356]);
  const at4 = S ? [0.25, 0.75, 1.25, 1.75].map((a) => [Math.cos(a * Math.PI) * 14.4, Math.sin(a * Math.PI) * 14.4]) : [[-8.2, -11.9], [-8.2, 11.9], [8.2, -11.9], [8.2, 11.9]];
  at4.forEach(([x, y], i) => screw(g.back, x, y, -3.3, 0.72, -1, 0.5 + i * 0.7));

  // steel bracelet: rows of a wide centre link between two narrower ones, on the same wrist curve as the strap
  const bracelet = (o, path, len, top) => {
    const P = 3.1, n = Math.floor(len / P), parts = w.shape === 'octagon' ? [[0, 0.44, M.body], [-0.36, 0.25, M.body], [0.36, 0.25, M.body]] : [[0, 0.3, M.polished], [-0.235, 0.15, M.body], [0.235, 0.15, M.body], [-0.41, 0.17, M.body], [0.41, 0.17, M.body]];
    const d = new THREE.Object3D();
    parts.forEach(([x, ww, mat], j) => {
      const m = new THREE.InstancedMesh(slab(rr(ww * W0 - 0.14, P - 0.16, 0.35), -0.95, 0.95, 0.28, 4), mat, n);
      for (let i = 0; i < n; i++) {
        const q = path[Math.min(path.length - 1, Math.round(((i + 0.5) * P / len) * (path.length - 1)))], k = q.w / W0;
        const off = j ? 0 : 0.12;
        d.position.set(x * q.w, q.y + Math.sin(q.th) * off, q.z + Math.cos(q.th) * off); d.rotation.set(-q.th, 0, 0); d.scale.set(k, 1, 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
      }
      m.castShadow = m.receiveShadow = true; o.add(m);
    });
    const q0 = path[0];
    add(o, slab(rr(W0 - 0.3, 3.4, 0.4), -1.1, 0.9, 0.35, 5), M.body, [0, q0.y - 0.6, q0.z]);
    if (top) { const q = path[path.length - 1]; add(o, slab(rr(W1 + 0.6, 9, 0.9), -1.15, 1.15, 0.4, 5), M.body, [0, q.y + 2, q.z], [-q.th, 0, 0]); }
    if (!top) o.rotation.z = Math.PI;
  };

  // strap: two padded leather halves swept along a wrist curve
  const [W0, W1, Y0] = S ? S.strap : [19.7, 15.6, 14.75];
  const U = w.croc ? 15 : 9;
  const half = (len, top) => {
    const o = new THREE.Group(), N = 90, K = 40, pos = [], uv = [], idx = [], path = [];
    let y = Y0, z = S ? -1.5 : -0.7;
    for (let i = 0; i <= N; i++) {
      const s = i / N, th = 0.1 + 1.45 * Math.pow(s, 0.85);
      const w = THREE.MathUtils.lerp(W0, W1, Math.min(1, s * 1.25)), t = THREE.MathUtils.lerp(3.1, 1.75, Math.min(1, s * 2.4));
      const tip = top ? 1 : Math.sqrt(Math.max(0.0004, 1 - Math.pow(Math.max(0, (s - 0.86) / 0.14), 2.4)));
      path.push({y, z, th, w: w * tip, t, s});
      y += Math.cos(th) * (len / N); z -= Math.sin(th) * (len / N);
    }
    if (w.bracelet) { bracelet(o, path, len, top); return o; }
    path.forEach((q, i) => {
      const e = Math.min(1, 0.55 + i * 0.16);
      let run = 0, px = 0, pt = 0;
      for (let k = 0; k <= K; k++) {
        const a = (k / K) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
        const X = Math.sign(c) * Math.pow(Math.abs(c), 0.32) * q.w / 2, T = Math.sign(sn) * Math.pow(Math.abs(sn), 0.62) * (q.t / 2) * e;
        pos.push(X, q.y + Math.sin(q.th) * T, q.z + Math.cos(q.th) * T);
        if (k) run += Math.hypot(X - px, T - pt);
        px = X; pt = T;
        uv.push(run / U, q.s * len / U);
      }
    });
    const R = K + 1;
    for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const a = i * R + k; idx.push(a, a + R, a + 1, a + 1, a + R, a + R + 1); }
    for (const [i, f] of [[0, 1], [N, 0]]) {
      const c = pos.length / 3, q = path[i];
      pos.push(0, q.y, q.z); uv.push(0, 0);
      for (let k = 0; k < K; k++) idx.push(...(f ? [c, i * R + k, i * R + k + 1] : [c, i * R + k + 1, i * R + k]));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    add(o, geo, M.leather);
    // stitching, black on black
    const st = [], at = (i, x, lift) => { const q = path[i]; return [x, q.y + Math.sin(q.th) * lift, q.z + Math.cos(q.th) * lift, q.th]; };
    for (let i = 4; i < N * 0.84; i += 2) for (const sx of [-1, 1]) st.push(at(i, sx * (path[i].w / 2 - 1.35), path[i].t / 2 * 0.93));
    const sm = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.12, 0.55, 3, 6), M.thread, st.length), d = new THREE.Object3D();
    st.forEach(([x, yy, zz, th], i) => { d.position.set(x, yy, zz); d.rotation.set(-th, 0, 0); d.updateMatrix(); sm.setMatrixAt(i, d.matrix); });
    sm.receiveShadow = true; o.add(sm);
    add(o, new THREE.CylinderGeometry(0.42, 0.42, W0 + 1, 20).rotateZ(Math.PI / 2), M.satin, [0, Y0 + 0.75, S ? -1.6 : -0.8]);
    if (top) {
      const q = path[N], b = new THREE.Group(), ring = rr(W1 + 3.8, 8.4, 1.6);
      ring.holes.push(rr(W1 + 0.6, 5.2, 0.7, THREE.Path));
      add(b, slab(ring, -0.6, 0.6, 0.45, 6), M.polished, [0, 2.6, 0]);
      add(b, slab(rr(0.9, 7, 0.4), 0.45, 0.95, 0.18, 3), M.polished, [0, 2.7, 0]);
      b.position.set(0, q.y, q.z); b.rotation.x = -q.th; o.add(b);
    } else {
      o.rotation.z = Math.PI;
      for (let i = 0; i < 5; i++) { const [x, yy, zz, th] = at(52 + i * 6, 0, path[52].t / 2 + 0.012); add(o, new THREE.CircleGeometry(0.5, 20), M.dark, [x, yy, zz], [-th, 0, 0]); }
    }
    return o;
  };
  const up = half(26, true), down = half(33, false);
  g.strap.add(up, down);

  // d[i] = how far gap i (under part i) is open, 0..1; d[6] brings the strap halves together
  const GAP = [13, 11, 13, 13, 15, 13];
  const pose = (d) => {
    let z = 0;
    const zs = [0];
    for (let i = 5; i >= 0; i--) { z += GAP[i] * d[i]; zs.unshift(z); }
    PARTS.forEach((q, i) => { g[q.key].position.z = zs[i]; });
    up.position.y = -9 * d[6]; down.position.y = 9 * d[6];
    return z;
  };
  const dispose = () => root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); o.dispose?.(); } });
  const setStrap = (c) => { M.leather.color.setHex(LEATHER[c]); if (!w.thread) M.thread.color.setHex(c === 'brown' ? 0x5d3018 : 0x2a2a2d); };
  return {root, groups: PARTS.map((q) => g[q.key]), pose, dispose, setStrap, strapX: W0 / 2 - 0.4};
}
