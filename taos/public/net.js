// الحساب والربع. بدون سيرفر تبقى اللعبة شغالة كضيف
'use strict';
const Net = (() => {
  const T = THREE, V3 = T.Vector3, { clamp } = World, $ = id => document.getElementById(id), PHR = ['يلا نطلع الطعس', 'تعال اسحبني', 'انتظروني', 'كفو', 'سباق؟', 'غرّزت'], WHY = ['اسم مسيء', 'مضايقة', 'غش'];
  let g, srv = false, me = null, ws = null, on = false, code = '', num = 0, tries = 0, dirty = 0, sendT = 0, stillT = 0, want = '', note = '', sure = '', info = '', hid = new Set(), alive = 0; const P = new Map();
  const call = async (p, b, o) => { const r = await fetch('/api/' + p, b === undefined ? {} : { method: 'POST', body: JSON.stringify(b), ...o }), j = await r.json().catch(() => null); if (!r.ok || !j) throw Object.assign(new Error(p), { status: r.status, why: j && j.why }); return j; };
  const pack = () => { const S = g.S; return { money: Math.round(S.money), car: S.car, own: S.own, up: S.up, col: S.col, done: S.done, best: S.best, rt: S.rt }; };
  // نجمع اللي بالجهاز واللي بالحساب، وما يضيع شي
  function take(m) {
    me = m; const o = m.save, S = g.S; if (!o) { push(); return; } if (m.saved > (S.at || 0)) { S.money = o.money; if (o.car !== S.car) S.car = o.car; Object.assign(S.col, o.col); }
    Object.assign(S.own, o.own); for (const c in o.up) S.up[c] = { ...o.up[c], ...S.up[c] }; Object.assign(S.done, o.done); for (const k of ['best', 'rt']) for (const i in o[k]) S[k][i] = Math.min(S[k][i] || 1e9, o[k][i]); g.loaded(); push();
  }
  function push(now) { if (!me) return; clearTimeout(dirty); const f = () => { dirty = 0; call('save', { save: pack() }, { keepalive: true }).catch(e => { if (e.status === 401) { me = null; } }); }; if (now) f(); else dirty = setTimeout(f, 6000); }
  async function init(o) {
    g = o; const m = /^#r-(\d{6})$/.exec(location.hash); if (m) want = m[1];
    if (!window.claude && /^http/.test(location.protocol) && !/\.github\.io$/.test(location.hostname)) try { const j = await call('me'); if (j.srv) { srv = true; if (j.name) take(j); } } catch { }
    addEventListener('visibilitychange', () => { if (document.hidden && dirty) push(true); }); addEventListener('hashchange', () => { const m = /^#r-(\d{6})$/.exec(location.hash); if (m) { want = m[1]; invited(); } });
  }
  function invited() { if (!want) return; if (!srv) { want = ''; return; } if (me) { const c = want; want = ''; join(c); } g.menu(true, me ? 'crew' : 'me'); }

  // ---- الغرفة
  // آخر رقم بالكود هو الخريطة، فكل اللي بالغرفة على نفس الأرض
  function join(c) {
    const k = MAPS.keys[+c[5]]; if (!k) { note = 'الكود مو صحيح.'; g.redraw(); return; } if (k !== World.k) { g.map(k, '', '#r-' + c); return; }
    leave(); code = c; tries = 0; note = 'ندخل الغرفة…'; dial(); g.redraw();
  }
  function dial() {
    const w = ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/room/' + code); let hi = false; alive = Date.now();
    w.onmessage = e => { alive = Date.now(); if (w !== ws || e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch { return; } if (!hi && m[0] === 'hi') { hi = true; on = true; tries = 0; note = ''; num = m[1]; for (const p of [...P.values()]) gone(p.n); m[2].forEach(add); w.send(JSON.stringify(['i', g.S.car, g.color()])); g.crewed(); history.replaceState(null, '', '#r-' + code); if (m[3]) Play.begin(m[3][0], false, { k: 7, ms: m[3][1] }); g.redraw(); } else if (hi) got(m); };
    w.onclose = e => { if (w !== ws) return; const full = e.code === 4001, rep = e.code === 4000; ws = null; if (!full && !rep && tries++ < 5) { on = on && true; note = 'انقطع النت، نرجّعك…'; setTimeout(() => { if (!ws && code) dial(); }, 600 * 2 ** tries); } else { const t = full ? 'الغرفة مليانة، أقصى عدد 8.' : rep ? 'فتحت اللعبة من مكان ثاني.' : 'ما قدرنا ندخل الغرفة. تأكد من النت.'; leave(); note = t; } g.redraw(); };
  }
  function leave() { const w = ws; ws = null; code = ''; if (w) try { w.close(1000); } catch { } for (const p of [...P.values()]) gone(p.n); if (on) { on = false; g.crewed(); } note = ''; if (/^#r-/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); }
  const tell = a => { if (ws && ws.readyState === 1 && on) ws.send(JSON.stringify(a)); };
  function add([n, name, car, col]) {
    const o = P.get(n); if (o) { if (o.car === car && o.col === col) return; gone(n); } const m = Car3D.build(car, col, true); m.paint.userData.dirt.value = .4; m.root.visible = false; g.scene.add(m.root);
    P.set(n, { n, name, car, col, m, tag: g.mkTag(name), buf: [], v: new V3(), spin: 0, s: { p: new V3(), q: new T.Quaternion(), steer: 0, wh: [0, 1, 2, 3].map(() => ({ len: .34, c: 1, rot: 0 })) } });
  }
  function gone(n) { const o = P.get(n); if (!o) return; o.tag.e.remove(); g.scene.remove(o.m.root); Car3D.drop(o.m.root); P.delete(n); }
  function got(m) {
    const p = P.get(m[1]); switch (m[0]) {
      case 'in': add(m.slice(1)); if (!p) g.say(`${m[2]} دخل`, '', 1600); g.redraw(); break; case 'out': if (p) { g.say(`${p.name} طلع`, '', 1400); gone(m[1]); g.redraw(); } break;
      case 's': if (p) { p.buf.push({ t: performance.now(), a: m.slice(2) }); if (p.buf.length > 12) p.buf.shift(); } break;
      case 'q': if (p && !hid.has(p.name) && PHR[m[2]]) { const t = PHR[m[2]]; p.tag.n = `${p.name}: ${t}`; p.tag.d = -1; clearTimeout(p.qt); p.qt = setTimeout(() => { p.tag.n = p.name; p.tag.d = -1; }, 5000); g.say(t, p.name, 1900); } break;
      case 'race': { const k = m[3].indexOf(num); if (Play.TRACKS[m[1]] && k >= 0) { g.menu(false); Play.begin(m[1], false, { k, ms: m[2] }); } break; }
      case 'fin': Play.friendFin(m[1], p ? p.name : '', m[2], m[1] === num); break; case 'rep': note = 'وصل بلاغك، وأخفينا اللاعب عندك.'; g.redraw(); break;
    }
  }
  const qa = new T.Quaternion(), qb = new T.Quaternion();
  function tick(dt, show) {
    if (!on) return; const now = performance.now(), ph = g.phys; if (ws && (sendT -= dt) < 0) { sendT = .1; const mv = ph.v.length() > .15 || ph.w.length() > .1; stillT -= .1; if (mv || stillT < 0) { stillT = 1; const r = (x, k = 100) => Math.round(x * k) / k; tell(['s', r(ph.p.x), r(ph.p.y), r(ph.p.z), r(ph.q.x, 1e4), r(ph.q.y, 1e4), r(ph.q.z, 1e4), r(ph.q.w, 1e4), r(ph.v.x), r(ph.v.y), r(ph.v.z), r(ph.steer), r(ph.wh[2].om, 10), r(ph.wh[2].len), g.inp.brake > .2 ? 1 : 0, r(ph.sink)]); } }
    if (ws && ws.readyState === 1 && now - (tick.p || 0) > 5000) { tick.p = now; ws.send('ping'); if (Date.now() - alive > 17000) ws.close(); }
    const at = now - 160; for (const p of P.values()) {
      const b = p.buf, h = hid.has(p.name); if (!b.length || h) { p.m.root.visible = false; g.tag(p.tag, p.s.p, false); continue; } let i = b.length - 1; while (i > 0 && b[i].t > at) i--; const A = b[i], B = b[i + 1], a = A.a, s = p.s; p.v.set(a[7], a[8], a[9]); qa.set(a[3], a[4], a[5], a[6]);
      if (B && B.t > A.t && A.t <= at) { const k = clamp((at - A.t) / (B.t - A.t), 0, 1), c = B.a, far = Math.hypot(c[0] - a[0], c[2] - a[2]) > 25; s.p.set(a[0] + (c[0] - a[0]) * (far ? 1 : k), a[1] + (c[1] - a[1]) * (far ? 1 : k), a[2] + (c[2] - a[2]) * (far ? 1 : k)); qa.slerp(qb.set(c[3], c[4], c[5], c[6]), k); } else { const e = clamp((at - A.t) / 1000, 0, .35); s.p.set(a[0], a[1], a[2]).addScaledVector(p.v, e); }
      s.q.copy(qa).normalize(); s.steer = a[10]; for (const w of s.wh) { w.len = clamp(a[12], .1, .5); w.rot += a[11] * dt; } p.m.root.visible = show; g.pose(p.m, s); p.m.tail.emissiveIntensity = a[13] ? 2.2 : .2; p.m.head.emissiveIntensity = World.time === 'day' || World.time === 'asr' ? .2 : 3;
      const sp = p.v.length(); if (show && sp > 4 && Math.random() < .35 && World.surf(s.p.x, s.p.z) % 4 === 0) { const y = World.height(s.p.x, s.p.z); World.puff(s.p.x - p.v.x / sp * 1.5, y + .1, s.p.z - p.v.z / sp * 1.5, p.v.x * .3, 1, p.v.z * .3, .8, 1.5, .35); }
      const tp = p.tp || (p.tp = new V3()); tp.copy(s.p); tp.y += 2; g.tag(p.tag, tp, show);
    }
  }

  // ---- الواجهة
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), link = () => `${location.origin}/#r-${code}`, offl = '<p>هذي نسخة تجربة، تلعب فيها كضيف وتقدمك محفوظ بجهازك. الحسابات والغرف ما انفتحت للحين.</p>', legal = '<p class="lg"><a href="privacy.html" target="_blank">الخصوصية</a> · <a href="terms.html" target="_blank">الشروط</a> · <a href="delete.html" target="_blank">حذف الحساب</a></p>', msg = () => note ? `<p class="nt" role="status">${esc(note)}</p>` : '';
  function crewHtml() {
    if (!srv) return `<div class="in"><div><h2>الربع</h2>${offl}</div></div>`; if (!me) return `<div class="in"><div><h2>الربع</h2><p>سجّل اسمك أول، وبعدها افتح غرفة وادعُ ربعك.</p><button class="it main" data-net="me">سجّل اسمك</button></div></div>`;
    if (!code) return `<div class="in"><div><h2>غرفة جديدة</h2>${msg()}<p>لين 8 سيارات. يدخلها بس اللي معه الكود أو الرابط، وتكون على ${World.M.ar}.</p><button class="it main" data-net="open">افتح غرفة</button></div><div><h2>عندك كود؟</h2><div class="fl"><input id="jc" inputmode="numeric" maxlength="6" autocomplete="off" aria-label="كود الغرفة" placeholder="000000"><button class="it main" data-net="join">ادخل</button></div></div></div>`;
    return `<div class="in"><div><h2>غرفة <span class="n">${code}</span></h2>${msg()}<button class="it main" data-net="share">ادعُ ربعك</button><button class="it" data-net="races">ابدأ سباق</button><button class="it" data-net="leave">اطلع من الغرفة</button></div><div><h2>بالغرفة ${P.size + 1}</h2><div class="it st"><span>${esc(me.name)}<small>أنت</small></span></div>${[...P.values()].map(p => `<div class="it st"><span>${esc(p.name)}</span><span class="ac"><button data-hide="${p.n}">${hid.has(p.name) ? 'أظهره' : 'أخفه'}</button><button data-rep="${p.n}">بلّغ</button></span></div>${sure === 'rep' + p.n ? `<div class="seg">${WHY.map((w, i) => `<button data-why="${i}" data-who="${p.n}">${w}</button>`).join('')}</div>` : ''}`).join('')}<div class="ph">${PHR.map((t, i) => `<button data-q="${i}">${t}</button>`).join('')}</div></div></div>`;
  }
  function meHtml() {
    if (!srv) return `<div class="in"><div><h2>حسابي</h2>${offl}${legal}</div></div>`;
    if (!me) return `<div class="in"><div><h2>سجّل اسمك</h2>${msg()}<p>اسم مستعار وبس، بدون إيميل ولا رقم. نحفظ تقدمك وتلعب مع ربعك.</p><input id="nn" maxlength="14" autocomplete="off" aria-label="الاسم المستعار" placeholder="اسمك باللعبة"><label class="ck"><input type="checkbox" id="ok"><span>عمري 13 أو أكثر، وموافق على <a href="terms.html" target="_blank">الشروط</a> و<a href="privacy.html" target="_blank">الخصوصية</a></span></label><button class="it main" data-net="new">سجّل</button><button class="it" data-a="x">العب كضيف</button></div><div><h2>عندي حساب</h2><p>اكتب رمز حسابك.</p><input id="lc" dir="ltr" autocomplete="off" aria-label="رمز الحساب" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"><button class="it" data-net="login">ادخل حسابي</button>${legal}</div></div>`;
    return `<div class="in"><div><h2>${esc(me.name)}</h2>${msg()}<div class="it st"><span>سباقات</span><span class="n">${me.races}</span></div><div class="it st"><span>فوز</span><span class="n">${me.wins}</span></div><div class="fl"><input id="nn" maxlength="14" autocomplete="off" aria-label="الاسم المستعار" value="${esc(me.name)}"><button class="it" data-net="name">غيّر</button></div></div><div><h2>الحساب</h2>${info ? `<p class="n cd">${info}</p><p>احفظه عندك ولا ترسله لأحد. تدخل فيه من جهاز ثاني.</p>` : ''}<button class="it" data-net="code">رمز حسابي</button><button class="it" data-net="logout">${sure === 'out' ? 'حفظت الرمز؟ اضغط للخروج' : 'اطلع من الحساب'}</button><button class="it" data-net="delete">${sure === 'del' ? 'متأكد؟ اضغط مرة ثانية للحذف النهائي' : 'احذف حسابي'}</button>${legal}</div></div>`;
  }
  async function click(d) {
    const S = sure; sure = ''; note = ''; const bad = e => e.status === 429 ? 'محاولات كثيرة. انتظر دقيقة.' : e.why === 'name' ? 'الاسم ما ينفع. حروف وأرقام، من 2 إلى 14، وبدون كلام مسيء.' : 'ما ضبط. تأكد من النت وجرّب.';
    if (d.q) { phrase(+d.q); g.menu(false); return; } if (d.hide) { const p = P.get(+d.hide); if (p) hid.has(p.name) ? hid.delete(p.name) : hid.add(p.name); } if (d.rep) sure = S === 'rep' + d.rep ? '' : 'rep' + d.rep; if (d.why) { const p = P.get(+d.who); if (p) { hid.add(p.name); tell(['rep', p.n, +d.why]); } }
    try {
      switch (d.net) {
        case 'me': case 'races': g.menu(true, d.net === 'me' ? 'me' : 'race'); return; case 'open': join(String(10000 + crypto.getRandomValues(new Uint32Array(1))[0] % 90000) + World.M.i); return;
        case 'join': { const c = $('jc').value.replace(/[٠-٩]/g, x => x.charCodeAt(0) - 1632).replace(/\D/g, ''); if (c.length === 6) { join(c); return; } note = 'الكود 6 أرقام.'; break; }
        case 'leave': leave(); break; case 'share': { const o = { title: 'طعوس', text: `تعال نطعّس، كود الغرفة ${code}`, url: link() }; if (navigator.share) { try { await navigator.share(o); } catch { } } else try { await navigator.clipboard.writeText(o.text + '\n' + o.url); note = 'انتسخ الرابط. أرسله لربعك.'; } catch { note = link(); } break; }
        case 'new': if (!$('ok').checked) { note = 'علّم على الموافقة أول.'; break; } take(await call('new', { name: $('nn').value, ok: true })); if (want) { invited(); return; } note = 'تم. تقدمك الحين محفوظ بحسابك.'; break;
        case 'login': try { take(await call('login', { code: $('lc').value })); } catch (e) { note = e.status === 404 ? 'الرمز مو صحيح.' : bad(e); } if (me && want) { invited(); return; } break;
        case 'name': me = await call('name', { name: $('nn').value }); note = 'تغيّر اسمك.'; break; case 'code': info = (await call('code', {})).code; break;
        case 'logout': if (S !== 'out') { sure = 'out'; break; } await call('save', { save: pack() }); await call('logout', {}); leave(); me = null; info = ''; break;
        case 'delete': if (S !== 'del') { sure = 'del'; break; } clearTimeout(dirty); leave(); await call('delete', {}); me = null; g.wipe(); return;
      }
    } catch (e) { note = bad(e); } g.redraw();
  }
  const phrase = i => { tell(['q', i]); if (on) g.say(PHR[i], '', 1200); };
  const score = async (t, ms, win) => { if (!me) return null; try { const l = await call('score', { t, ms, win }); me.races++; if (win) me.wins++; return l; } catch { return null; } };
  const near = (p, r) => { let b = null, m = r * r; for (const o of P.values()) { const d = o.s.p.distanceToSquared(p); if (o.buf.length && !hid.has(o.name) && d < m) { m = d; b = o; } } return b; };
  return { init, tick, invited, crewHtml, meHtml, click, phrase, score, near, push, join, leave, race: t => tell(['race', t]), fin: t => tell(['fin', t]), players: () => [...P.values()], top: async t => { if (!srv) return []; try { return await call('board?t=' + t); } catch { return []; } }, look: () => tell(['i', g.S.car, g.color()]), get on() { return on; }, get code() { return code; }, get me() { return me; }, get srv() { return srv; } };
})();
