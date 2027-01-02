// يد التحكم: القيادة تماثلية، والقوائم كلها تنمشي بالأسهم. ما تشتغل ولا تصرف شي إلا إذا فيه يد مشبوكة
'use strict';
const Pad = (() => {
  const $ = id => document.getElementById(id), st = { on: false, steer: 0, gas: 0, brake: 0, hand: 0, ps: false }, { abs, sign, max, min } = Math;
  let g, was = [], box = null, cur = null, idx = 0, rep = 0, dir = '', lock = false, seen = false, rum = 0, fresh = false;
  const KEYS = () => { const k = st.ps ? ['R2', 'L2', '✕', '□', '△', '○', 'L1 و R1', 'Options'] : ['RT', 'LT', 'A', 'X', 'Y', 'B', 'LB و RB', 'Menu']; return `${k[0]} بترول، ${k[1]} بريك، ${k[2]} هاند بريك، ${k[3]} احفر أو اعدل أو ادخل، ${k[4]} كاميرا، ${k[5]} هرن، ${k[6]} القير، ${k[7]} القائمة. الأسهم: فوق الدبل، تحت الهوا، يسار صاجات، يمين ونش. ${st.ps ? 'Share' : 'View'} نادِ خويك.`; };
  const dead = (v, d) => abs(v) < d ? 0 : sign(v) * (abs(v) - d) / (1 - d), seenB = e => e && e.isConnected && !e.disabled && e.getClientRects().length > 0;
  const zero = () => { st.steer = st.gas = st.brake = st.hand = 0; };
  function use(on) { if (st.on === on) return; st.on = on; $('stage').classList.toggle('padon', on); if (!on) { zero(); pick(null); } g.keys(); }
  function pick(e) { if (cur) cur.classList.remove('pf'); cur = e; if (!e) return; e.classList.add('pf'); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  // القائمة المفتوحة الحين، أو لا شي وقت القيادة
  function where() { if (!$('menu').hidden) return $('menu'); if (!$('res').hidden) return $('res'); return { title: $('title'), garage: $('gar'), photo: $('ph') }[g.mode()] || null; }
  const list = b => [...b.querySelectorAll('button,input,a[href]')].filter(seenB);
  function mid(e) { const r = e.getBoundingClientRect(), a = g.loc({ clientX: r.left, clientY: r.top }), b = g.loc({ clientX: r.right, clientY: r.bottom }); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, abs(a[0] - b[0]) / 2, abs(a[1] - b[1]) / 2]; }
  // أقرب زر بالاتجاه: اللي قدامه مباشرة أولى من اللي على جنب
  function next(box, cur, dx, dy) {
    const [x, y, w, h] = mid(cur), col = e => e.closest('.in>div'), k = col(cur); let b = null, m = 1e9; for (const e of list(box)) { if (e === cur) continue; const [X, Y, W, H] = mid(e), a = (X - x) * dx + (Y - y) * dy, c = abs((X - x) * dy) + abs((Y - y) * dx), o = max(0, c - (dy ? w + W : h + H)); if (a < 6 || o > a * (dy ? 2.5 : 1.5)) continue; const s = dy ? a + o * 1.1 + c * .25 + (k && col(e) && col(e) !== k ? 1e3 : 0) : a + o * 3 + c * .3 + (o > 0 ? 1e4 : 0); if (s < m) { m = s; b = e; } }
    return b;
  }
  function go(dx, dy) { const b = next(box, cur, dx, dy);
    if (b) { pick(b); idx = list(box).indexOf(b); Snd.click(); } else if (dy) box.scrollBy(0, dy * 90);
  }
  function tabs(d) { const T = [...box.querySelectorAll(box.id === 'menu' ? '[data-tab]' : '#tabs button')].filter(seenB); if (!T.length) return; const i = T.findIndex(e => e.classList.contains('on')), n = (i + d + T.length) % T.length; T[n].click(); const L = list(box), t = [...box.querySelectorAll(box.id === 'menu' ? '[data-tab]' : '#tabs button')][n]; pick(t); idx = L.indexOf(t); }
  function back() { if (box.id === 'menu') { const x = box.querySelector('[data-a=x]'); if (x) x.click(); } else if (box.id === 'res') $('resX').click(); else if (box.id === 'gar') $('gGo').click(); else if (box.id === 'ph') g.photo(); }
  function ui(hit, p, dt) {
    zero(); const L = list(box); if (!seenB(cur) || !box.contains(cur)) pick(cur && L.length ? L[max(0, min(idx, L.length - 1))] : box.querySelector('.it.main,.mps .on,.cta,#its .on') || L[1] || L[0] || null);
    if (!cur) return; const x = dead(p.axes[0] || 0, .5), y = dead(p.axes[1] || 0, .5), b = i => p.buttons[i] && p.buttons[i].pressed, d = b(12) || y < 0 && abs(y) >= abs(x) ? 'u' : b(13) || y > 0 && abs(y) >= abs(x) ? 'd' : b(14) || x < 0 ? 'l' : b(15) || x > 0 ? 'r' : '';
    if (fresh) dir = d, rep = .38; else rep -= dt; if (d && !fresh && (d !== dir || rep <= 0)) { rep = d === dir ? .12 : .38; go(d === 'l' ? -1 : d === 'r' ? 1 : 0, d === 'u' ? -1 : d === 'd' ? 1 : 0); } dir = d;
    if (hit(4)) tabs(-1); else if (hit(5)) tabs(1); else if (hit(0)) { lock = true; idx = L.indexOf(cur); if (cur.tagName === 'INPUT') { cur.focus(); if (cur.type === 'checkbox') cur.click(); } else cur.click(); } else if (hit(1)) { lock = true; back(); } else if (hit(9) && box.id === 'menu') back();
  }
  const click = (...ids) => { for (const i of ids) { const e = $(i); if (seenB(e)) { e.click(); return true; } } return false; };
  function drive(hit, p) {
    const b = i => p.buttons[i] ? p.buttons[i].value || +p.buttons[i].pressed : 0; if (lock && !b(0) && !b(1)) lock = false; const x = dead(p.axes[0] || 0, .1); st.steer = -sign(x) * min(1, abs(x)) ** 1.35; st.gas = dead(b(7), .04); st.brake = dead(b(6), .04); st.hand = b(0) && !lock ? 1 : 0;
    if (hit(9)) { zero(); g.menu(); return; } if (hit(1)) Snd.horn(); if (hit(2)) click('dig', 'flip', 'tOff', 'goG', 'ent'); if (hit(3)) g.cam(); if (hit(4)) g.gear(-1); if (hit(5)) g.gear(1); if (hit(8)) click('tTow', 'rB', 'goX'); if (hit(11)) { g.photo(); return; } if (hit(12)) $('b4').click(); if (hit(13)) g.air(); if (hit(14)) $('tBrd').click(); if (hit(15)) $('tWin').click();
  }
  function poll(dt) {
    if (!seen || !navigator.getGamepads) return; let p = null; for (const q of navigator.getGamepads()) if (q && q.connected && q.buttons.length > 9) { const act = q.buttons.some(b => b.pressed) || q.axes.slice(0, 4).some(v => abs(v) > .35); if (act || !p) p = q; if (act) break; }
    if (!p) { if (st.on) { use(false); if (g.mode() === 'drive' && $('menu').hidden) g.menu(); } seen = false; return; }
    const now = p.buttons.map(b => b.pressed); let hit = i => now[i] && !was[i]; if (!st.on) { if (!now.some(Boolean) && !p.axes.slice(0, 4).some(v => abs(v) > .35)) return; st.ps = /054c|playstation|dualsense|dualshock/i.test(p.id); was = now.map(() => true); use(true); fresh = true; g.hello(); Snd.start(); }
    const rx = dead(p.axes[2] || 0, .14), ry = dead(p.axes[3] || 0, .14); if (rx || ry) g.look(rx * dt * 420, ry * dt * 260);
    const w = where(); if (w !== box) { if (w) { idx = 0; pick(null); } else pick(null); box = w; } if (fresh && !now.some(Boolean) && !p.axes.slice(0, 2).some(v => abs(v) > .35)) fresh = false; if (box) { if (fresh) hit = () => false; ui(hit, p, dt); } else drive(hit, p); was = now; rum = max(0, rum - dt);
  }
  // هزة مع الضربات
  function bump(f) { if (!st.on || rum > 0) return; rum = .12; for (const p of navigator.getGamepads()) if (p && p.vibrationActuator && p.vibrationActuator.playEffect) p.vibrationActuator.playEffect('dual-rumble', { duration: 90 + 160 * f, strongMagnitude: min(1, f), weakMagnitude: min(1, f * .7) }).catch(() => { }); }
  function init(o) { g = o; const wake = () => { seen = true; }; addEventListener('gamepadconnected', wake); try { if ([...navigator.getGamepads()].some(Boolean)) wake(); } catch { } addEventListener('pointerdown', () => use(false), true); addEventListener('keydown', e => { if (e.target.tagName !== 'INPUT') use(false); }, true); }
  return { init, poll, bump, st, next, list, get help() { return KEYS(); } };
})();
