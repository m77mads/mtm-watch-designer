{
  const $ = s => document.querySelector(s), R = Math.random, now = () => Date.now();
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const KEY = 'shoot-v1', BACK = 'shoot-v1-backup';
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
  const parse = t => { try { const s = JSON.parse(t); return L.valid(s) ? s : null; } catch { return null; } };

  // ---- الحفظ: نسخة أساسية، ونسخة احتياط من آخر مرة فتحت اللعبة، ورمز تنسخه ----
  let S, note = '', canSave = true;
  function load() {
    const raw = get(KEY), a = parse(raw), b = a || parse(get(BACK));
    if (raw && !a) { put(KEY + '-broken', raw); note = b ? 'الحفظ كان فيه خلل، ورجعنا لك النسخة الاحتياطية.' : 'ما قدرنا نقرأ الحفظ القديم. بدينا من جديد.'; }
    if (a) put(BACK, raw);
    return b || L.newGame(R);
  }
  const save = () => { canSave = put(KEY, JSON.stringify(S)); };
  const pack = () => btoa(unescape(encodeURIComponent(JSON.stringify(S))));
  const unpack = t => { try { return parse(decodeURIComponent(escape(atob(t.trim())))); } catch { return null; } };
  S = load();

  // ---- الصوت ----
  let AC; const tone = (f, d, v = .12, type = 'triangle', to) => {
    if (S.mute) return; try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
      const o = AC.createOscillator(), a = AC.createGain(), t = AC.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(a).connect(AC.destination); o.start(); o.stop(t + d); } catch {} };
  const tune = a => a.forEach((f, i) => setTimeout(() => tone(f, .22), i * 110));
  let toastT; const toast = m => { const e = $('#toast'); e.textContent = m; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => e.hidden = true, 3200); };

  const coat = c => L.COATS[c.coat][c.sex], byId = id => S.herd.find(c => c.id === id);
  const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const kind = c => !L.isAdult(c, now()) ? 'حوار' : c.sex === 'm' ? 'فحل' : 'ناقة';
  const status = c => c.due ? 'لقحة، تولد بعد ' + clock(c.due - now()) : !L.isAdult(c, now()) ? 'يكبر بعد ' + clock(c.adultAt - now()) : kind(c) + ' ' + coat(c) + '، قوة ' + L.power(c);
  function fit(cv) { const d = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return [g, w, h]; }
  function portrait(cv) {
    const c = byId(cv.dataset.c) || cv.camel; if (!c || !cv.clientWidth) return; const [g, w, h] = fit(cv); g.clearRect(0, 0, w, h);
    const s = h / 128; g.translate(w / 2 - 20 * s, h * .93); g.scale(s, s); Art.shadow(g, 0, 0, 40); Art.camel(g, { coat: c.coat, traits: c.traits, baby: !L.isAdult(c, now()) });
  }
  const portraits = root => root.querySelectorAll('canvas[data-c]').forEach(portrait);
  const card = (c, on) => `<button class="cam" data-id="${esc(c.id)}"${on === undefined ? '' : ` aria-pressed="${on}"`}><canvas data-c="${esc(c.id)}"></canvas><b>${esc(c.name)}</b><span data-s="${esc(c.id)}">${status(c)}</span></button>`;

  // ---- المراح ----
  let sig = '';
  function render(force) {
    $('#coins').textContent = S.coins.toLocaleString('en'); $('#bSound').textContent = S.mute ? 'صامت' : 'صوت'; $('#bSound').setAttribute('aria-pressed', !S.mute);
    const q = L.QUESTS[S.quest], e = $('#quest'), ok = q && q.done(S); e.hidden = !q;
    if (q) { e.classList.toggle('ok', ok); e.firstElementChild.textContent = (ok ? 'تمّت: ' : 'المهمة: ') + q.text; e.lastElementChild.textContent = ok ? 'خذ ' + q.pay : '+' + q.pay; }
    const k = S.herd.map(c => c.id + c.name + L.isAdult(c, now()) + !!c.due).join();
    if (force || k !== sig) { sig = k; const x = $('#herd').scrollLeft; $('#herd').innerHTML = S.herd.map(c => card(c)).join(''); $('#herd').scrollLeft = x; portraits($('#herd')); }
    document.querySelectorAll('[data-s]').forEach(x => { const c = byId(x.dataset.s); if (c) { const t = status(c); if (x.textContent !== t) x.textContent = t; } });
  }
  function tick() {
    const born = L.births(S, now(), R);
    if (born.length) { S.born += born.length; save(); tune([520, 660, 880]); const c = born[0]; toast(born.length > 1 ? `وصلك ${born.length} حيران جدد!` : `مبروك! حوار ${coat(c)} اسمه ${c.name}` + (c.jump ? `، طلع مميز في ${L.STAT_NAMES[c.jump]}` : '')); }
    render();
  }
  const actors = new Map();
  function drawMrah(t, dt) {
    const [g, W, H] = fit($('#mrah')), hor = H * .52, s = L.clamp(H / 400, .55, 1.25);
    Art.sky(g, W, H, hor); Art.dunes(g, W, hor + 6, H * .16, 120, 150, '#e6a869', '#f4c184'); Art.dunes(g, W, hor + H * .1, H * .15, 700, 210, '#dc9654', '#ecb273');
    g.fillStyle = '#d68f4d'; g.fillRect(0, hor + H * .08, W, H); Art.palm(g, W * .07, hor + H * .17, s * 1.25); Art.palm(g, W * .13, hor + H * .2, s * .9); Art.tent(g, W * .8, hor + H * .2, s * 1.15);
    g.strokeStyle = '#7b4428'; g.lineWidth = 3 * s; for (let x = -10; x < W; x += 46 * s) { g.beginPath(); g.moveTo(x, hor + H * .27); g.lineTo(x, hor + H * .2); g.stroke(); } g.lineWidth = 1.6 * s; for (const y of [.22, .25]) { g.beginPath(); g.moveTo(0, hor + H * y); g.lineTo(W, hor + H * y); g.stroke(); }
    for (const c of S.herd) if (!actors.has(c.id)) actors.set(c.id, { x: .12 + R() * .76, y: R(), to: R(), wait: R() * 6, d: R() < .5 ? -1 : 1, ph: R() * 6 });
    for (const id of actors.keys()) if (!byId(id)) actors.delete(id);
    for (const c of S.herd.slice().sort((a, b) => actors.get(a.id).y - actors.get(b.id).y)) {
      const a = actors.get(c.id); let gait = 0;
      if (!calm) { if (a.wait > 0) { a.wait -= dt; if (a.wait <= 0) a.to = .1 + R() * .8; } else { const dx = a.to - a.x; if (Math.abs(dx) < .01) a.wait = 3 + R() * 7; else { a.d = Math.sign(dx); a.x += a.d * dt * 26 / W * s; a.ph += dt * 3.4; gait = .1; } } }
      const y = hor + H * (.31 + a.y * .13), k = s * (.78 + a.y * .3); a.sx = a.x * W; a.sy = y; a.k = k;
      g.save(); g.translate(a.sx, y); g.scale(k * a.d, k); Art.shadow(g, 0, 0, L.isAdult(c, now()) ? 40 : 22); Art.camel(g, { coat: c.coat, traits: c.traits, baby: !L.isAdult(c, now()), phase: a.ph, gait, t: calm ? 0 : t + a.y * 9, blanket: c.sex === 'm' ? 1 : 0 }); g.restore();
    }
  }
  $('#mrah').addEventListener('click', e => {
    const b = e.target.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    const hit = S.herd.filter(c => { const a = actors.get(c.id); return a && Math.abs(x - a.sx) < 55 * a.k && y < a.sy + 10 && y > a.sy - 110 * a.k; }).sort((p, q) => actors.get(q.id).y - actors.get(p.id).y)[0];
    if (hit) showCamel(hit.id);
  });

  // ---- النوافذ ----
  const dlg = $('#dlg'), box = dlg.firstElementChild;
  function sheet(title, html) { box.innerHTML = `<div class="hd"><h2>${title}</h2><button data-x aria-label="سكّر">✕</button></div>` + html; box.querySelector('[data-x]').onclick = () => dlg.close(); if (!dlg.open) dlg.showModal(); portraits(box); return box; }
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); }); dlg.addEventListener('close', () => render(true));

  function showCamel(id, sure) {
    const c = byId(id); if (!c) return; const adult = L.isAdult(c, now()), no = L.sellBlock(S, c, now());
    const b = sheet(esc(c.name), `<canvas class="big" data-c="${esc(id)}"></canvas><p class="soft" data-s="${esc(id)}">${status(c)}</p>
      ${c.traits.length || c.wins ? `<div class="tags">${c.traits.map(t => `<span>${L.TRAITS[t]}</span>`).join('')}${c.wins ? `<span>فاز ${c.wins} من ${c.races}</span>` : ''}</div>` : ''}
      ${L.STATS.map(k => `<div class="st"><b>${L.STAT_NAMES[k]}</b><div class="bar"><i style="width:${c.cap[k]}%"></i><i style="width:${c.now[k]}%"></i><em>${c.now[k]} من ${c.cap[k]}</em></div><button class="go" data-k="${k}" ${!adult || c.now[k] >= c.cap[k] || S.coins < L.trainCost(c, k) ? 'disabled' : ''}>${c.now[k] >= c.cap[k] ? 'وصل حدّه' : 'درّب بـ ' + L.trainCost(c, k)}</button></div>`).join('')}
      <label>الاسم<input id="nm" maxlength="14" value="${esc(c.name)}" autocomplete="off"></label>
      <button id="sell" ${no ? 'disabled' : ''}>${no ? 'ما ينباع: ' + no : sure ? 'متأكد؟ اضغط مرة ثانية للبيع بـ ' + L.price(c) : 'بيع بـ ' + L.price(c)}</button>`);
    b.querySelectorAll('[data-k]').forEach(x => x.onclick = () => { if (L.train(S, c, x.dataset.k, now())) { S.trained++; save(); tone(440, .15, .12, 'triangle', 700); showCamel(id); render(); box.querySelector(`[data-k=${x.dataset.k}]`).focus(); } });
    $('#nm').onchange = e => { const n = e.target.value.trim(); if (n) { c.name = n; save(); box.querySelector('h2').textContent = n; } else e.target.value = c.name; };
    $('#sell').onclick = () => { if (!sure) return showCamel(id, true); const p = L.sell(S, c, now()); if (p) { save(); dlg.close(); toast(`انباع ${c.name} بـ ${p}`); } };
  }

  let mom, dad;
  function showBreed() {
    const t = now(), F = S.herd.filter(c => c.sex === 'f' && L.canBreed(c, t)), M = S.herd.filter(c => c.sex === 'm' && L.isAdult(c, t));
    const full = S.herd.length + S.herd.filter(c => c.due).length >= L.MAX_HERD;
    if (!F.some(c => c.id === mom)) mom = F[0]?.id; if (!M.some(c => c.id === dad)) dad = M[0]?.id;
    const a = byId(mom), d = byId(dad), list = (A, sel) => `<div class="pick">${A.map(c => card(c, c.id === sel)).join('')}</div>`;
    const b = sheet('لقّح', full ? `<p>المراح ممتلئ (${L.MAX_HERD}). بيع واحد عشان يوسع لحوار جديد.</p>` : !F.length ? `<p>كل النياق لقحة أو ما كبرت. كل شوط تدخله يقرّب الولادة ${L.RACE_SKIP_MS / 1000} ثانية.</p><button class="go" id="toRace">ادخل شوط</button>` :
      `<p>اختر الناقة</p>${list(F, mom)}<p>اختر الفحل</p>${list(M, dad)}
      <p class="soft">الحوار ياخذ من الاثنين، وأحيانًا يطلع أقوى منهم أو بلون نادر. التدريب ما يتوارث. الولادة بعد دقيقتين حتى لو سكّرت اللعبة.</p>
      <div class="row"><button class="go" id="doB">لقّح ${esc(a.name)} من ${esc(d.name)}</button>${F.length > 1 ? `<button id="doAll">لقّح الكل من أقوى فحل</button>` : ''}</div>`);
    b.querySelectorAll('.cam').forEach(x => x.onclick = () => { const c = byId(x.dataset.id); c.sex === 'f' ? mom = c.id : dad = c.id; showBreed(); });
    const ok = n => { if (!n) return; S.bred += n; save(); tune([440, 560]); dlg.close(); toast(n > 1 ? `تلقّحت ${n} نياق` : `${a.name} صارت لقحة`); };
    if ($('#doB')) $('#doB').onclick = () => ok(+L.breed(S, a, d, now(), R)); if ($('#doAll')) $('#doAll').onclick = () => ok(L.breedAll(S, now(), R)); if ($('#toRace')) $('#toRace').onclick = showRace;
  }

  let runner, tier;
  function showRace() {
    const A = S.herd.filter(c => L.canRace(c, now())).sort((a, b) => L.power(b) - L.power(a)); if (!A.some(c => c.id === runner)) runner = A[0].id; if (tier === undefined || tier > S.tier) tier = S.tier;
    const b = sheet('ادخل شوط', `<div class="pick">${A.map(c => card(c, c.id === runner)).join('')}</div>
      ${L.TIERS.map((T, i) => `<button class="tier" data-t="${i}" aria-pressed="${i === tier}" ${i > S.tier ? 'disabled' : ''}><span>${T.name}<small>${i > S.tier ? 'يفتح لما تفوز بـ' + L.TIERS[i - 1].name : `${T.dist} متر، المنافسين حول قوة ${T.level}` + (S.best[i] ? `، أفضل وقت ${S.best[i].toFixed(1)}` : '')}</small></span><b>${T.prizes[0]}</b></button>`).join('')}
      <p class="soft">الدخول مجاني، وكل مركز له جائزة.</p><button class="go" id="start">يلا</button>`);
    b.querySelectorAll('.cam').forEach(x => x.onclick = () => { runner = x.dataset.id; showRace(); }); b.querySelectorAll('.tier').forEach(x => x.onclick = () => { tier = +x.dataset.t; showRace(); });
    $('#start').onclick = () => { dlg.close(); startRace(); };
  }

  function showSave() {
    const b = sheet('الحفظ', `<p>${canSave ? 'حلالك ينحفظ في هذا الجهاز بعد كل حركة، ومعه نسخة احتياطية.' : 'المتصفح مانع الحفظ. انسخ الرمز قبل ما تطلع.'}</p><p class="soft">لو بتغيّر جهازك أو تمسح المتصفح، انسخ الرمز واحتفظ فيه.</p>
      <textarea id="code" aria-label="رمز الحفظ" spellcheck="false">${pack()}</textarea><div class="row"><button class="go" id="copy">انسخ الرمز</button><button id="paste">رجّع من الرمز</button></div><p class="soft" id="msg">للاسترجاع: امسح الخانة والصق رمزك القديم، ثم اضغط «رجّع».</p>`);
    $('#copy').onclick = async () => { const c = $('#code'); c.value = pack(); try { await navigator.clipboard.writeText(c.value); $('#msg').textContent = 'انتسخ.'; } catch { c.focus(); c.select(); $('#msg').textContent = 'حددنا لك الرمز، انسخه يدوي.'; } };
    let sure = false; $('#code').oninput = () => { sure = false; $('#paste').textContent = 'رجّع من الرمز'; };
    $('#paste').onclick = () => { const s = unpack($('#code').value); if (!s) return void ($('#msg').textContent = 'الرمز ناقص أو غلط. حلالك الحالي ما تغيّر.'); if (!sure) { sure = true; $('#paste').textContent = `متأكد؟ فيه ${s.herd.length} رؤوس و${s.coins} نقد`; return; } put(BACK, JSON.stringify(S)); S = s; save(); dlg.close(); toast('رجع حلالك'); };
  }

  // ---- السباق ----
  const BIBS = ['#ffb52e', '#1b6f86', '#3e7a3e', '#5d3a8c', '#e9e2d4'], GR = ['بدري!', 'زينة', 'ضربة معلّم!'];
  let X = null;
  function startRace() {
    const c = byId(runner), me = L.racer(c), rs = L.rivals(tier, R); rs.splice(2, 0, me);
    rs.forEach((x, i) => { x.lane = i; x.ph = R() * 6; x.wh = 0; }); let b = 1; rs.forEach(x => x.bib = x === me ? BIBS[0] : BIBS[b++]);
    X = { me, rs, t: 0, pre: S.races ? 3 : 1e9, D: L.TIERS[tier].dist, T: L.TIERS[tier], tier, msg: '', msgT: 0, dust: [], end: 0, cam: 0, look: .44, shown: 4 };
    $('#race').hidden = false; $('#toast').hidden = true; $('#whip').textContent = S.races ? 'استعد' : 'فهمت، ابدأ'; $('#whip').focus({ preventScroll: true });
  }
  function hit() {
    if (!X || X.end) return; if (X.pre > 1e6) { X.pre = 3; $('#whip').textContent = 'استعد'; return; } if (X.pre > 0) return;
    const g = L.whip(X.me, L.grade(L.needle(X.t))); if (g < 0) return; X.me.wh = .22; X.msg = X.me.wind < 4 ? 'تعب! خله يتنفس' : GR[g]; X.grade = g; X.msgT = .7; tone([150, 330, 520][g], .12, .16, g ? 'triangle' : 'square', [90, 440, 780][g]);
  }
  function stepRace(dt) {
    if (X.pre > 0) { if (X.pre > 1e6) return; X.pre -= dt; const n = Math.ceil(X.pre); if (n !== X.shown) { X.shown = n; tone(n > 0 ? 330 : 660, .2); if (n <= 0) $('#whip').textContent = 'اضرب'; } return; }
    X.t += dt; X.msgT -= dt;
    for (const x of X.rs) { const w = x.cool; L.step(x, dt, X.t, X.D, R); if (x.ai && x.cool > w) x.wh = .22; x.wh -= dt; x.ph += x.v * dt * .82; if (!calm && R() < dt * 9) X.dust.push({ x: x.pos - 1 - R(), lane: x.lane, a: 1, r: 3 + R() * 5 }); }
    for (const d of X.dust) d.a -= dt * 1.5; X.dust = X.dust.filter(d => d.a > 0);
    if (X.me.time && !X.end) { X.end = X.t + 1.6; tune([520, 660, 780, 1040]); }
    if (X.end && X.t > X.end) finish();
  }
  function finish() {
    const r = X; X = null; for (let i = 0; i < 9000 && r.rs.some(x => !x.time); i++) { r.t += 1 / 60; for (const x of r.rs) L.step(x, 1 / 60, r.t, r.D, R); }
    const ord = L.order(r.rs), place = ord.indexOf(r.me) + 1, out = L.settle(S, r.tier, r.me.camel, place, r.me.time); if (out.unlocked) tier = S.tier; save(); $('#race').hidden = true;
    const names = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس'];
    sheet(place === 1 ? 'الناموس لك!' : 'المركز ' + names[place - 1], `<canvas class="big" data-c="${esc(r.me.camel.id)}"></canvas><p><b>+${out.prize} نقد</b>${out.record ? '، وأفضل وقت لك' : ''}${out.unlocked ? `، وانفتح لك ${L.TIERS[S.tier].name}!` : ''}</p>
      <ol>${ord.map((x, i) => `<li class="${x === r.me ? 'me' : ''}"><b>${i + 1}</b><span>${esc(x.camel.name)}</span><b>${x.time ? x.time.toFixed(2) + ' ث' : 'ما كمل'}</b></li>`).join('')}</ol>
      ${place > 1 ? `<p class="soft">${L.power(r.me.camel) + 12 < r.T.level ? 'هجنك أضعف من المنافسين. درّبه أو لقّح لجيل أقوى.' : 'اضرب في وسط الأخضر، ووفّر النفس لآخر ١٠٠ متر.'}</p>` : ''}
      <div class="row"><button class="go" id="again">شوط ثاني</button><button id="home">المراح</button></div>`);
    $('#again').onclick = () => { dlg.close(); tick(); startRace(); }; $('#home').onclick = () => dlg.close(); render(true);
  }
  function drawRace() {
    const [g, W, H] = fit($('#track')), me = X.me, wide = H < 520, hor = H * (wide ? .36 : .34), s = L.clamp(Math.min(W / 430, H / 620), .62, 1.5), M = 22 * s, others = X.rs.reduce((n, x) => n + (x === me ? 0 : x.pos), 0) / 4;
    X.look += (L.clamp(.44 + (me.pos - others) * .03, .36, .62) - X.look) * .03; // الكاميرا تميل لجهة المنافسين
    const top = hor + H * .1, gap = H * (wide ? .065 : .062); X.cam = me.pos * M - W * X.look; const sx = p => p * M - X.cam;
    Art.sky(g, W, H, hor); Art.dunes(g, W, hor + 4, H * .1, X.cam * .04 + 300, 140, '#e9b074', '#f6c88d'); Art.dunes(g, W, hor + H * .05, H * .08, X.cam * .12, 190, '#dd9a58', '#edb577');
    g.fillStyle = '#cf8745'; g.fillRect(0, hor + H * .04, W, H);
    // السيارات تمشي جنب المضمار
    for (let i = 0; i < 3; i++) Art.car(g, W * (.12 + i * .4) + Math.sin(X.t * .5 + i * 2) * 26 * s, hor + H * .062, s * .62, X.t * 9);
    const y0 = hor + H * .085, y1 = top + gap * 5.1; g.fillStyle = '#e8b57a'; g.fillRect(0, y0, W, y1 - y0); g.fillStyle = '#deA566'; for (let i = Math.floor(X.cam / M / 10); i * 10 * M - X.cam < W; i++) if (i % 2) g.fillRect(i * 10 * M - X.cam, y0, 10 * M, y1 - y0);
    const rail = (y, h, k) => { g.strokeStyle = '#fff8ea'; g.lineWidth = 3.4 * s * k; g.beginPath(); g.moveTo(0, y - h); g.lineTo(W, y - h); g.stroke(); g.lineWidth = 2.6 * s * k; for (let i = Math.floor(X.cam / M / 5); i * 5 * M - X.cam < W; i++) { g.beginPath(); g.moveTo(i * 5 * M - X.cam, y); g.lineTo(i * 5 * M - X.cam, y - h); g.stroke(); } };
    rail(y0, 15 * s, .8);
    g.textAlign = 'center'; for (let d = 100; d < X.D; d += 100) { const x = sx(d); if (x < -60 || x > W + 60) continue; g.fillStyle = '#7d1a30'; g.fillRect(x - 1.5, y0 - 50 * s, 3, 50 * s); g.beginPath(); g.roundRect(x - 27 * s, y0 - 66 * s, 54 * s, 24 * s, 5); g.fill(); g.fillStyle = '#fff3dd'; g.font = `800 ${14 * s}px Alexandria,Tahoma`; g.fillText(X.D - d, x, y0 - 49 * s); }
    const line = (p, fin) => { const x = sx(p); if (x < -80 || x > W + 80) return; const n = 10, h = (y1 - y0) / n; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 && fin ? '#21110f' : '#fff8ea'; g.fillRect(x + j * 8 * s, y0 + i * h, 8 * s, h + 1); } if (fin) { g.fillStyle = '#7d1a30'; g.fillRect(x, y0 - 120 * s, 6 * s, 120 * s); g.fillRect(x - 60 * s, y0 - 130 * s, 130 * s, 36 * s); g.fillStyle = '#ffb52e'; g.font = `400 ${26 * s}px Lalezar,Alexandria,Tahoma`; g.fillText('النهاية', x + 5 * s, y0 - 103 * s); } };
    line(1.6, false); line(X.D, true);
    for (const x of X.rs) {
      const y = top + gap * (x.lane + .35), k = s * (.84 + x.lane * .05), px = sx(x.pos) - 60 * k;
      g.fillStyle = '#f6d6a8'; for (const d of X.dust) if (d.lane === x.lane) { g.globalAlpha = d.a * .6; g.beginPath(); g.arc(sx(d.x) - 60 * k, y - (1 - d.a) * 20 * s, d.r * s * (1.7 - d.a), 0, 7); g.fill(); } g.globalAlpha = 1;
      if (px < -160 * s || px > W + 160 * s) continue; if (x === me) { g.strokeStyle = '#ffb52e'; g.lineWidth = 4 * s; g.beginPath(); g.ellipse(px + 4 * k, y, 54 * k, 9 * k, 0, 0, 7); g.stroke(); }
      g.save(); g.translate(px, y); g.scale(k, k); Art.shadow(g, 0, 0, 44); Art.camel(g, { coat: x.camel.coat, traits: x.camel.traits, phase: x.ph, gait: L.clamp(x.v / 11, 0, 1), jockey: 1, bib: x.bib, whip: x.wh > 0, t: X.t }); g.restore();
    }
    rail(y1 + 6 * s, 24 * s, 1.3);
    // الشريط العلوي: وين كل واحد
    const ink = '#3b0915', bw = Math.min(W - 150, 560), bx = W / 2 - bw / 2 + 18, place = L.order(X.rs).indexOf(me) + 1; g.fillStyle = ink; g.beginPath(); g.roundRect(bx - 12, 14, bw + 24, 36, 10); g.fill(); g.fillStyle = '#7d1a30'; g.fillRect(bx, 30, bw, 4);
    for (const x of [...X.rs.filter(x => x !== me), me]) { g.fillStyle = x.bib; g.beginPath(); g.arc(bx + bw * Math.min(1, x.pos / X.D), 32, x === me ? 9 : 6, 0, 7); g.fill(); }
    g.textAlign = 'left'; g.direction = 'rtl'; g.fillStyle = '#fff8ea'; g.strokeStyle = ink; g.lineWidth = 6; g.lineJoin = 'round'; g.textAlign = 'center'; g.font = `400 ${34 * Math.max(.9, s)}px Lalezar,Alexandria,Tahoma`;
    const big = (m, y, c) => { g.strokeText(m, W / 2, y); g.fillStyle = c || '#fff8ea'; g.fillText(m, W / 2, y); };
    if (X.pre <= 0) big('المركز ' + place, 92); if (X.end) big(place === 1 ? 'الناموس!' : 'وصلت!', hor * .8, '#ffb52e'); else if (X.pre <= 0 && X.msgT > 0) big(X.msg, hor * .82, ['#ffc0b0', '#fff8ea', '#ffb52e'][X.grade]);
    if (X.pre > 0 && X.pre < 1e6) { g.font = `400 ${90 * s}px Lalezar,Alexandria,Tahoma`; big(String(Math.ceil(X.pre)), hor * .9, '#ffb52e'); }
    // المؤشر والنفس
    const uw = wide ? Math.min(W - 260, 420) : Math.min(W * .86, 420), ux = wide ? 20 : W / 2 - uw / 2, uy = wide ? H - 74 : H - 172 - 0; g.fillStyle = ink; g.beginPath(); g.roundRect(ux - 10, uy - 12, uw + 20, 78, 14); g.fill();
    const seg = (a, b, c) => { g.fillStyle = c; g.fillRect(ux + uw * a, uy, uw * (b - a), 28); }; seg(0, 1, '#a8485b'); seg(.3, .7, '#e7cf7a'); seg(.415, .585, '#4caf6a');
    const nx = ux + uw * (X.pre > 0 ? .5 : L.needle(X.t)); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(nx - 4, uy - 7, 8, 42, 4); g.fill();
    g.fillStyle = '#5a0f20'; g.fillRect(ux, uy + 42, uw - 52, 14); g.fillStyle = me.wind < 25 ? '#ff7a5c' : '#7fd0d6'; g.fillRect(ux, uy + 42, (uw - 52) * me.wind / 100, 14); g.fillStyle = '#fff3dd'; g.font = '600 14px Alexandria,Tahoma'; g.fillText('النفس', ux + uw - 22, uy + 54);
    if (X.pre > 1e6) { const w = Math.min(W - 32, 400), h = 150, y = Math.max(66, hor * .5), x = W / 2 - w / 2; g.fillStyle = '#fff3dd'; g.beginPath(); g.roundRect(x, y, w, h, 14); g.fill(); g.fillStyle = ink; g.font = '800 17px Alexandria,Tahoma'; g.fillText('اضرب لما المؤشر يوصل الأخضر', W / 2, y + 38); g.font = '400 15px Alexandria,Tahoma'; g.fillText('كل ضربة تاخذ من نفس هجنك.', W / 2, y + 72); g.fillText('لا تستعجل، ووفّر للنهاية.', W / 2, y + 98); g.fillText('اضغط أي مكان، أو زر المسافة.', W / 2, y + 126); }
  }
  $('#race').addEventListener('pointerdown', e => { if (e.target.id !== 'quit') { e.preventDefault(); hit(); } });
  addEventListener('keydown', e => { if (!X || e.repeat || e.target.id === 'quit') return; if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); hit(); } });
  $('#whip').addEventListener('click', e => { if (e.detail === 0) hit(); }); // قارئ الشاشة
  $('#quit').onclick = () => { X = null; $('#race').hidden = true; render(true); };

  $('#bRace').onclick = showRace; $('#bBreed').onclick = showBreed; $('#bSave').onclick = showSave;
  $('#bSound').onclick = () => { S.mute = !S.mute; save(); render(); tone(520, .15); };
  $('#herd').onclick = e => { const b = e.target.closest('.cam'); if (b) showCamel(b.dataset.id); };
  $('#quest').onclick = () => { const q = L.QUESTS[S.quest]; if (q.done(S)) { S.coins += q.pay; S.quest++; save(); tune([520, 780]); toast(`+${q.pay} نقد`); render(); } else if (q.go === 'race') showRace(); else if (q.go === 'breed') showBreed(); else showCamel(S.herd[0].id); };
  addEventListener('storage', e => { if (e.key === KEY && !X) { const s = parse(e.newValue); if (s) { S = s; if (dlg.open) dlg.close(); render(true); } } }); // لو فاتحها في نافذتين

  let last = performance.now(), sec = 0;
  function frame(n) { const dt = Math.min(.05, (n - last) / 1000); last = n; if (X) { stepRace(dt); if (X) drawRace(); } else { drawMrah(n / 1000, dt); if ((sec += dt) > .5) { sec = 0; tick(); } } requestAnimationFrame(frame); }
  const g = L.gift(S, new Date()); save(); tick(); render(true); if (note) toast(note); else if (g) toast(`هدية اليوم: +${g} نقد`);
  new ResizeObserver(() => { portraits($('#herd')); if (dlg.open) portraits(box); }).observe(document.body);
  requestAnimationFrame(frame);
  window.__shoot = { get S() { return S; }, get X() { return X; }, step: n => { for (let i = 0; i < n && X; i++) stepRace(1 / 60); }, hit, tick };
}
