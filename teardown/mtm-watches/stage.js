// Black studio: softbox environment, one shadow-casting key, the watch, and the label overlay.
import * as THREE from 'three';
import {buildWatch, PARTS} from './model.js';
import dials from './dials.js';

export const FOV = 20;

export async function createStage(canvas, app) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 20, 2000);

  const env = new THREE.Scene();
  env.background = new THREE.Color(0x0c0c0e);
  const box = (w, h, pos, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(k, k, k * 1.02), side: THREE.DoubleSide}));
    m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m);
  };
  // overhead, reaching behind the watch so tilted flats catch it; stepped so they pick up a gradient
  box(16, 3, [0, 10, 4.5], 2.2);
  box(16, 3, [0, 11, 1], 1.6);
  box(7, 5, [-5, 11, -3], 1.5);
  box(9, 5, [4, 11, -3], 1.0);
  box(2.4, 16, [-10, 1, 4], 11);    // left strip
  box(1.2, 16, [10, 2, 3.4], 5);    // right strip, stepped
  box(1.8, 16, [10.5, 2, 1.6], 2);
  box(9, 9, [-4, 3, 11], 1.5);      // front panels: what the flat back mirrors
  box(5, 9, [7, 0, 10], 0.8);
  box(5, 5, [-9.5, 5, 7], 0.6);
  box(14, 2, [0, -10, 4], 2);       // low bounce
  box(3, 10, [-7, 3, -9], 6);       // back rims
  box(2, 10, [8.5, 2, -8], 2.2);
  box(2, 10, [6, 2, -10], 0.8);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.015).texture;
  scene.environmentIntensity = 0.9;

  const key = new THREE.DirectionalLight(0xfff6ea, 1.9);
  key.position.set(-90, 150, 170);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  Object.assign(key.shadow.camera, {left: -75, right: 75, top: 75, bottom: -75, near: 20, far: 480});
  key.shadow.radius = 3.5; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.06;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xcfdcff, 1.1);
  rim.position.set(120, 60, -60); scene.add(rim);

  const pivot = new THREE.Group();
  scene.add(pivot);

  // labels
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.id = 'leaders'; app.appendChild(svg);
  const labels = PARTS.map((p) => {
    const el = document.createElement('div');
    el.className = 'label'; el.textContent = p.name; app.appendChild(el);
    const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    svg.appendChild(ln);
    return {el, ln};
  });
  let watch, boxes;
  const load = async (w, opts) => {
    const next = await buildWatch(w, {dialUrl: dials[w.dial], ...opts});
    if (watch) { pivot.remove(watch.root); watch.dispose(); }
    watch = next; pivot.add(watch.root); watch.pose([0, 0, 0, 0, 0, 0, 0]);
    pivot.quaternion.identity(); watch.root.position.set(0, 0, 0); pivot.updateMatrixWorld(true);
    // leaders of rounded parts start on the part, not at the empty corner of its box
    const k = w.shape === 'rect' ? 1 : 0.8;
    boxes = watch.groups.map((g) => {
      const b = new THREE.Box3().setFromObject(g).translate(g.position.clone().negate()), o = [];
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) o.push(new THREE.Vector3(x * k, y * k, z));
      return o;
    });
    // strap leaders start at the leather by the lugs, not at the empty corner of its box
    const x = watch.strapX;
    boxes[6] = [[x, 9], [x, -9], [-x, 9], [-x, -9]].map((p) => new THREE.Vector3(...p, -0.5));
  };

  const size = {w: 1, h: 1};
  const resize = (dpr) => {
    size.w = innerWidth; size.h = innerHeight;
    renderer.setPixelRatio(dpr); renderer.setSize(size.w, size.h);
    camera.aspect = size.w / size.h; camera.updateProjectionMatrix();
    svg.setAttribute('viewBox', `0 0 ${size.w} ${size.h}`);
  };
  const v = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

  // s: {d[7], show[7], pitch, yaw, spin, w, h (visible box in watch units), ox, oy, user (quaternion)}
  const frame = (s) => {
    const depth = watch.pose(s.d);
    watch.root.position.z = -depth / 2;
    pivot.quaternion.setFromAxisAngle(X, s.pitch).multiply(q1.setFromAxisAngle(Y, s.yaw)).multiply(q2.setFromAxisAngle(Z, s.spin));
    if (s.user) pivot.quaternion.premultiply(s.user);
    const k = 2 * Math.tan((FOV * Math.PI) / 360), D = Math.max(s.h / k, s.w / (k * camera.aspect));
    camera.position.set(0, 0, D);
    camera.near = Math.max(20, D - 160); camera.far = D + 220; camera.updateProjectionMatrix(); // tight range: thin parts must not flicker
    const px = size.h / (k * D); // screen pixels per watch unit
    camera.setViewOffset(size.w, size.h, -s.ox * px, s.oy * px + (s.shift || 0) * size.h, size.w, size.h);
    camera.updateMatrixWorld(); scene.updateMatrixWorld();
    renderer.render(scene, camera);
    const fs = Math.min(size.w / 720, size.h / 1280);
    const on = [];
    labels.forEach(({el, ln}, i) => {
      const a = s.show[i];
      el.style.opacity = a; ln.style.opacity = a * 0.75;
      if (a <= 0.001) return;
      let mx = -1e9, cy = 0;
      for (const c of boxes[i]) {
        v.copy(c).applyMatrix4(watch.groups[i].matrixWorld).project(camera);
        const x = (v.x * 0.5 + 0.5) * size.w;
        if (x > mx) { mx = x; cy = (-v.y * 0.5 + 0.5) * size.h; }
      }
      on.push({el, ln, a, mx, cy, y: cy, h: el.offsetHeight});
    });
    on.sort((p, q) => p.cy - q.cy);
    // push overlapping names apart; a name that is still fading in pushes less
    for (let n = 0; n < 12; n++) for (let i = 1; i < on.length; i++) {
      const p = on[i - 1], q = on[i], gap = (p.h * 0.5 + q.h * 0.5) * 0.98 * Math.min(p.a, q.a) - (q.y - p.y);
      if (gap > 0) { p.y -= gap / 2; q.y += gap / 2; }
    }
    const col = Math.max(...on.map((p) => p.mx)) + 46 * fs; // one column, clear of every part
    for (const {el, ln, a, mx, cy, y, h} of on) {
      const lx = Math.min(size.w - el.offsetWidth - 26 * fs, Math.max(mx + 46 * fs, s.labelX ? s.labelX * size.w : col));
      el.style.transform = `translate(${lx + (1 - a) * 24}px, ${y - h / 2}px)`;
      ln.setAttribute('x1', Math.min(mx + 6 * fs, lx - 12 * fs)); ln.setAttribute('x2', lx - 12 * fs);
      ln.setAttribute('y1', cy); ln.setAttribute('y2', y);
    }
  };
  return {renderer, scene, camera, load, get watch() { return watch; }, frame, resize, size, key};
}
