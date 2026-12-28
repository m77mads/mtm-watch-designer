// Every MTM store watch, taken apart piece by piece. Built on the teardown skill's kit.
import * as THREE from 'three';
import {runSim} from 'teardown-kit/runtime.js';
import tajawal from './tajawal-800.woff2';
import amiri from './amiri-700.woff2';
import {createStage} from './stage.js';
import dials from './dials.js';
import {PARTS} from './model.js';
import {SHAPES, WATCHES} from './watches.js';
import {BACK, BACK_WIDE, DURATION, HERO, OPEN, filmState, mix} from './film.js';

const root = document.documentElement;
root.lang = 'ar'; root.dir = 'rtl';
const font = (n, b64, weight) => new FontFace(n, `url(data:font/woff2;base64,${b64})`, {weight}).load().then((f) => document.fonts.add(f));

runSim({duration: DURATION, fps: 60, hud: {enabled: false, title: 'فك ساعات MTM', subtitle: ''}, director: {enabled: false}}, async ({canvas, capture}) => {
  await Promise.all([font('Tajawal', tajawal, '800'), font('Amiri', amiri, '700')]);
  const app = document.getElementById('app');
  const el = (tag, cls, txt, parent = app) => { const e = document.createElement(tag); e.className = cls; if (txt) e.textContent = txt; parent.appendChild(e); return e; };
  const st = await createStage(canvas, app);

  const byId = (id) => WATCHES.find((w) => w.id === id);

  if (capture) {
    const w = byId(window.__SIM_CONFIG?.watch) || WATCHES[0];
    await st.load(w, {name: 'محمد', strap: w.straps?.[0]});
    const hook = el('div', 'cap top', 'شنو داخل ساعتك؟'), end = el('div', 'cap top', w.engrave ? 'اسمك على الظهر' : w.name);
    return {
      resize: () => st.resize(devicePixelRatio),
      render(t) { const s = filmState(t, w.shape === 'rect' ? BACK : BACK_WIDE); hook.style.opacity = s.hook; end.style.opacity = s.end; st.frame(s); return {}; },
    };
  }

  root.classList.add('live');
  // ?w=<id> opens one watch; ?embed hides the picker, for a product page
  const query = new URLSearchParams(location.search);
  let w = byId(query.get('w')) || WATCHES[0], shape = query.has('w') ? w.shape : 'all', name = 'محمد', strap;
  // state: n parts are off, in order from the glass down
  let n = 0, view = 'front', zoom = 1, last = performance.now(), dirty = 60;
  const d = Array(7).fill(0), user = new THREE.Quaternion(), target = new THREE.Quaternion();
  let cur = {...HERO};
  st.key.shadow.mapSize.set(2048, 2048);

  const head = el('div', 'head');
  if (query.has('embed')) root.classList.add('embed');
  const tabs = el('div', 'tabs', '', head), list = el('div', 'list', '', head), title = el('div', 'title', '', head);
  const heading = el('h1', '', '', title), link = el('a', 'link', 'شوفها بالمتجر', title);
  link.target = '_blank'; link.rel = 'noopener';
  const tab = [['all', 'الكل'], ...SHAPES].map(([k, t]) => {
    const b = el('button', 'chip', t, tabs);
    b.onclick = () => { shape = k; if (k !== 'all' && w.shape !== k) open(WATCHES.find((x) => x.shape === k)); else picker(); };
    return [k, b];
  });
  const card = WATCHES.map((x) => {
    const b = el('button', `card ${x.shape}`, '', list), i = el('img', '', '', b);
    i.src = dials[x.dial]; i.alt = ''; el('span', '', x.name, b);
    b.onclick = () => open(x);
    return [x, b];
  });
  const picker = () => {
    tab.forEach(([k, b]) => b.setAttribute('aria-pressed', k === shape));
    card.forEach(([x, b]) => { b.hidden = shape !== 'all' && x.shape !== shape; b.setAttribute('aria-pressed', x === w); });
    const b = card.find(([x]) => x === w)[1], r = b.getBoundingClientRect(), l = list.getBoundingClientRect();
    list.scrollBy({left: r.left + r.width / 2 - l.left - l.width / 2});
  };
  let ticket = 0;
  const open = async (x) => {
    const t = ++ticket;
    w = x; strap = x.straps?.[0]; picker();
    heading.textContent = x.name; link.hidden = !x.url; if (x.url) link.href = x.url;
    await st.load(x, {name, strap});
    if (t !== ticket) return;
    d.fill(0); n = 0; view = 'front'; zoom = 1; target.identity(); user.identity(); cur = {...HERO, yaw: HERO.yaw - 0.9};
    if (!query.has('embed')) history.replaceState(null, '', `?w=${x.id}`);
    sync();
  };

  const ui = el('div', 'ui');
  const chips = el('div', 'chips', '', ui);
  const chip = PARTS.map((p, i) => { const b = el('button', 'chip', p.name, chips); b.onclick = () => toggle(i); return b; });
  const row = el('div', 'row', '', ui);
  const btn = (t, fn, cls = '') => { const b = el('button', 'btn ' + cls, t, row); b.onclick = fn; return b; };
  const next = btn('فك القطعة الجاية', () => set(n + 1), 'main');
  const prev = btn('رجّع آخر قطعة', () => set(n - 1));
  const all = btn('فك الكل', () => set(n === 7 ? 0 : 7));
  const flip = btn('شوف الظهر', () => { view = view === 'back' ? 'front' : 'back'; if (view === 'back') n = 0; target.identity(); zoom = 1; sync(); if (view === 'back' && w.engrave && matchMedia('(hover: hover)').matches) input.select(); });
  const extra = el('div', 'row', '', ui);
  const swatch = [['black', 'سير أسود'], ['brown', 'سير بني']].map(([k, t]) => { const b = el('button', 'btn small', t, extra); b.onclick = () => { strap = k; st.watch.setStrap(k); sync(); }; return [k, b]; });
  const field = el('label', 'field', 'الاسم على الظهر', extra), input = el('input', '', '', field);
  input.maxLength = 14; input.value = name; input.dir = 'auto'; input.autocomplete = 'off';
  let wait;
  input.oninput = () => { clearTimeout(wait); wait = setTimeout(async () => { name = input.value.trim(); await st.load(w, {name, strap}); dirty = 60; }, 350); };
  el('div', 'note', 'الماكينة والظهر رسم توضيحي', ui);
  for (const e of [ui, head]) e.addEventListener('keydown', (v) => v.stopPropagation());
  const sync = () => {
    chip.forEach((b, i) => { b.classList.toggle('off', i < n); b.setAttribute('aria-pressed', i < n); });
    next.disabled = n === 7; prev.disabled = n === 0;
    all.textContent = n === 7 ? 'ركّب الكل' : 'فك الكل';
    flip.textContent = view === 'back' ? 'شوف الوجه' : 'شوف الظهر';
    swatch.forEach(([k, b]) => { b.hidden = !(w.straps?.length > 1); b.setAttribute('aria-pressed', k === strap); });
    field.hidden = !(view === 'back' && w.engrave);
    dirty = 60;
  };
  const set = (k) => { n = Math.max(0, Math.min(7, k)); if (n && view === 'back') { view = 'front'; target.identity(); } sync(); };
  // taking a part off also takes off what sits above it; putting it back puts back what sits below it
  const toggle = (i) => set(i < n ? i : i + 1);
  await open(w);

  // drag turns the watch, wheel or pinch zooms, a tap on a part takes it off or puts it back
  const pts = new Map(); let moved = 0, pinch = 0;
  const ray = new THREE.Raycaster(), q = new THREE.Quaternion();
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; pinch = 0; });
  canvas.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); dirty = 60;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()], r = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoom = Math.max(0.4, Math.min(1.8, zoom * pinch / r));
      pinch = r; moved = 99; return;
    }
    target.premultiply(q.setFromEuler(new THREE.Euler(dy * 0.008, dx * 0.008, 0)));
  });
  const release = (e) => {
    const had = pts.delete(e.pointerId); pinch = 0;
    if (!had || pts.size || moved > 6 || e.type === 'pointercancel') return;
    ray.setFromCamera(new THREE.Vector2((e.clientX / st.size.w) * 2 - 1, 1 - (e.clientY / st.size.h) * 2), st.camera);
    const hit = ray.intersectObject(st.watch.root, true)[0];
    if (!hit) return;
    let o = hit.object; while (o.userData.part === undefined) o = o.parent;
    toggle(o.userData.part);
  };
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom = Math.max(0.4, Math.min(1.8, zoom * Math.exp(e.deltaY * 0.001))); dirty = 60; }, {passive: false});

  return {
    resize: () => { st.resize(Math.min(devicePixelRatio, 2)); dirty = 60; },
    render() {
      const now = performance.now(), k = 1 - Math.exp(-Math.min(0.1, (now - last) / 1000) * 5.5);
      last = now;
      if (dirty <= 0) return {};
      const goal = view === 'back' ? (w.shape === 'rect' ? BACK : BACK_WIDE) : mix(HERO, OPEN, n ? 0.45 + 0.55 * (n / 7) : 0);
      let move = 0;
      const step = (a, b) => { move = Math.max(move, Math.abs(b - a)); return a + (b - a) * k; };
      for (let i = 0; i < 7; i++) d[i] = step(d[i], i < n ? 1 : 0);
      for (const key of Object.keys(cur)) cur[key] = step(cur[key], goal[key]);
      move = Math.max(move, user.angleTo(target)); user.slerp(target, k);
      dirty = move > 0.0015 ? 60 : dirty - 1;
      // the watch sits in the free band between the picker and the controls
      const top = head.offsetHeight, bottom = ui.offsetHeight, H = st.size.h, free = Math.max(0.3, (H - top - bottom) / H);
      const fill = st.size.w < 700 ? 0.8 : 0.88, h = (cur.h * zoom * fill) / free;
      st.frame({...cur, w: cur.w * zoom * fill, h, shift: (bottom - top) / 2 / H, d, show: d.map((x) => Math.max(0, x * 1.4 - 0.4)), user, labelX: st.size.w < 700 ? 0.68 : 0});
      return {};
    },
  };
});
