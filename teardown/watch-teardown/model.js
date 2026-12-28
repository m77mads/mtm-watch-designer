// Geometry of the rectangular quartz watch. Front faces +z, 12 o'clock is +y. Proportions follow img/nakhla-rect.jpg;
// the units are arbitrary, not a specification. The movement and case back are not in the photo: they are illustrative.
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

// pebbled leather height map, tileable
const leather = () => canvas(512, 512, (c, W, H) => {
  const r = rng(7), n = 900, P = [];
  for (let i = 0; i < n; i++) P.push([r() * W, r() * H]);
  const G = 16, cell = W / G, grid = Array.from({length: G * G}, () => []);
  P.forEach((p) => grid[Math.floor(p[1] / cell) * G + Math.floor(p[0] / cell)].push(p));
  const im = c.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let a = 1e9, b = 1e9;
    const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      for (const p of grid[((gy + j + G) % G) * G + ((gx + i + G) % G)]) {
        let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y);
        dx = Math.min(dx, W - dx); dy = Math.min(dy, H - dy);
        const d = Math.hypot(dx, dy);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
    }
    const v = 255 * Math.min(1, (b - a) / 7) ** 0.5, k = 4 * (y * W + x);
    im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255;
  }
  c.putImageData(im, 0, 0);
});

// colour + normal maps of the brushed back with the name cut into it
const engraving = (name) => {
  const W = 1024, H = 1408, r = rng(11);
  const text = canvas(W, H, (c) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff'; c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.font = '700 600px "Amiri"';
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

export async function buildWatch({dialUrl, name}) {
  const M = {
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
    glass: new THREE.MeshPhysicalMaterial({color: 0x000000, roughness: 0.02, ior: 1.6, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, envMapIntensity: 1.2, specularIntensity: 0.8}),
  };
  const grain = tex(leather());
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  M.leather = new THREE.MeshPhysicalMaterial({color: 0x101012, roughness: 0.52, bumpMap: grain, bumpScale: 0.8, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x55565c)});
  M.thread = new THREE.MeshStandardMaterial({color: 0x2a2a2d, roughness: 0.8});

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
  add(g.glass, slab(rr(19.3, 23.5, 0.7), 1.95, 2.85, 0.26, 5), M.glass).castShadow = false;

  // hands, at the photo's position
  const hand = (len, w, z) => {
    const s = new THREE.Shape();
    s.moveTo(-w * 0.26, 0); s.lineTo(-w * 0.32, len * 0.2); s.quadraticCurveTo(-w * 0.62, len * 0.6, -w * 0.42, len * 0.8);
    s.lineTo(0, len); s.lineTo(w * 0.42, len * 0.8); s.quadraticCurveTo(w * 0.62, len * 0.6, w * 0.32, len * 0.2); s.lineTo(w * 0.26, 0);
    return slab(s, z, z + 0.16, 0.05, 2);
  };
  const hour = add(g.hands, hand(5.9, 0.95, 1.22), M.black);
  const minute = add(g.hands, hand(8.7, 0.9, 1.5), M.black);
  minute.rotation.z = -Math.PI / 3;
  hour.rotation.z = (55 * Math.PI) / 180;
  add(g.hands, disc(0.95, 1.12, 1.46), M.black);
  add(g.hands, disc(0.82, 1.46, 1.84), M.black);
  add(g.hands, disc(0.24, 1.8, 1.9, 0.04), M.steel);

  // dial, printed with the artwork taken from the photo
  const img = await new THREE.TextureLoader().loadAsync(dialUrl);
  img.colorSpace = THREE.SRGBColorSpace; img.anisotropy = 8;
  const DW = 19.2, DH = 23.4;
  add(g.dial, slab(rr(DW, DH, 0.5), 0.5, 0.88, 0.05, 2), M.satin);
  add(g.dial, planarUV(new THREE.ShapeGeometry(rr(DW - 0.1, DH - 0.1, 0.45)), DW, DH), new THREE.MeshPhysicalMaterial({map: img, color: 0xdedede, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.3, envMapIntensity: 0.4}), [0, 0, 0.885]).castShadow = false;
  add(g.dial, new THREE.RingGeometry(0.34, 0.46, 40), M.steel, [0, 0, 0.893]);
  add(g.dial, new THREE.CircleGeometry(0.34, 32), M.dark, [0, 0, 0.892]);

  // quartz movement (illustrative): holder, plate, cell, coil, circuit, wheels
  const mv = g.movement;
  const holder = rr(18.8, 22.8, 0.8);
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

  // case: bezel frame between two full-length polished flanks, ribbed crown at 3
  const fr = rr(21, 28.6, 0.5);
  fr.holes.push(rr(19.4, 23.6, 0.7, THREE.Path));
  add(g.case, slab(fr, -2.5, 2.55, 0.34, 6), M.steel);
  const p = new THREE.Shape();
  p.moveTo(-13, -2.3); p.lineTo(-16, -3.1); p.quadraticCurveTo(-17.6, -3.5, -17.5, -1.7); p.quadraticCurveTo(-17.3, 1.7, -14.3, 2.35);
  p.quadraticCurveTo(0, 3.5, 14.3, 2.35); p.quadraticCurveTo(17.3, 1.7, 17.5, -1.7); p.quadraticCurveTo(17.6, -3.5, 16, -3.1); p.lineTo(13, -2.3);
  const flank = new THREE.ExtrudeGeometry(p, {depth: 1.1, bevelSize: 0.85, bevelThickness: 0.85, bevelOffset: -0.85, bevelSegments: 10, curveSegments: 40});
  flank.translate(0, 0, 0.85);
  flank.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
  const fg = toCreasedNormals(flank, 0.8);
  add(g.case, fg, M.steel, [10.1, 0, 0]);
  add(g.case, fg, M.steel, [-12.9, 0, 0]);
  const toX = [0, Math.PI / 2, 0];
  add(g.case, cyl(1.0, 1.4), M.satin, [13.1, 0, 0], toX);
  add(g.case, slab(gearShape(1.95, 22, 0.24), 0, 2.1, 0.22, 4, 8), M.steel, [13.35, 0, 0], toX);
  add(g.case, disc(1.45, 2.0, 2.3, 0.14), M.steel, [13.35, 0, 0], toX);

  // back, with the name
  const BW = 19.8, BH = 27.2;
  add(g.back, slab(rr(BW, BH, 1.2), -3.35, -2.52, 0.25, 5), M.steel);
  const eng = engraving(name);
  const face = planarUV(new THREE.ShapeGeometry(rr(BW - 0.5, BH - 0.5, 1)), BW, BH).rotateY(Math.PI);
  add(g.back, face, new THREE.MeshPhysicalMaterial({...eng, metalness: 1, roughness: 0.34, normalScale: new THREE.Vector2(1, 1)}), [0, 0, -3.356]);
  for (const x of [-1, 1]) for (const y of [-1, 1]) screw(g.back, x * 8.2, y * 11.9, -3.3, 0.72, -1, 0.5 + x * 0.4 + y * 0.9);

  // strap: two padded leather halves swept along a wrist curve
  const half = (len, top) => {
    const o = new THREE.Group(), N = 90, K = 40, pos = [], uv = [], idx = [], path = [];
    let y = 14.75, z = -0.7;
    for (let i = 0; i <= N; i++) {
      const s = i / N, th = 0.1 + 1.45 * Math.pow(s, 0.85);
      const w = THREE.MathUtils.lerp(19.7, 15.6, Math.min(1, s * 1.25)), t = THREE.MathUtils.lerp(3.1, 1.75, Math.min(1, s * 2.4));
      const tip = top ? 1 : Math.sqrt(Math.max(0.0004, 1 - Math.pow(Math.max(0, (s - 0.86) / 0.14), 2.4)));
      path.push({y, z, th, w: w * tip, t, s});
      y += Math.cos(th) * (len / N); z -= Math.sin(th) * (len / N);
    }
    path.forEach((q, i) => {
      const e = Math.min(1, 0.55 + i * 0.16);
      let run = 0, px = 0, pt = 0;
      for (let k = 0; k <= K; k++) {
        const a = (k / K) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
        const X = Math.sign(c) * Math.pow(Math.abs(c), 0.32) * q.w / 2, T = Math.sign(sn) * Math.pow(Math.abs(sn), 0.62) * (q.t / 2) * e;
        pos.push(X, q.y + Math.sin(q.th) * T, q.z + Math.cos(q.th) * T);
        if (k) run += Math.hypot(X - px, T - pt);
        px = X; pt = T;
        uv.push(run / 9, q.s * len / 9);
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
    add(o, new THREE.CylinderGeometry(0.42, 0.42, 20.7, 20).rotateZ(Math.PI / 2), M.satin, [0, 15.5, -0.8]);
    if (top) {
      const q = path[N], b = new THREE.Group(), ring = rr(19.4, 8.4, 1.6);
      ring.holes.push(rr(16.2, 5.2, 0.7, THREE.Path));
      add(b, slab(ring, -0.6, 0.6, 0.45, 6), M.steel, [0, 2.6, 0]);
      add(b, slab(rr(0.9, 7, 0.4), 0.45, 0.95, 0.18, 3), M.steel, [0, 2.7, 0]);
      b.position.set(0, q.y, q.z); b.rotation.x = -q.th; o.add(b);
    } else {
      for (let i = 0; i < 5; i++) { const [x, yy, zz, th] = at(52 + i * 6, 0, path[52].t / 2 + 0.012); add(o, new THREE.CircleGeometry(0.5, 20), M.dark, [x, yy, zz], [-th, 0, 0]); }
      o.rotation.z = Math.PI;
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
  return {root, groups: PARTS.map((q) => g[q.key]), pose};
}
