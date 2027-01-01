const $ = i => document.getElementById(i), call = async (p, b) => { const r = await fetch('/api/' + p, b ? { method: 'POST', body: JSON.stringify(b) } : {}); return [r.status, await r.json().catch(() => ({}))]; };
let mine = false, sure = false; const reset = () => { sure = false; $('b').textContent = 'احذف حسابي نهائياً'; };
call('me').then(([s, o]) => { if (s === 200 && o.name) { mine = true; $('f').hidden = true; $('who').textContent = 'الحساب المفتوح في هذا المتصفح: ' + o.name; } }).catch(() => {});
$('c').oninput = reset;
$('b').onclick = async () => {
  if (!mine && !$('c').value.trim()) { $('say').textContent = 'اكتب رمز الحساب أول.'; return; }
  if (!sure) { sure = true; $('b').textContent = 'متأكد؟ اضغط مرة ثانية للحذف'; return; }
  try {
    if (!mine) { const [s] = await call('login', { code: $('c').value }); if (s !== 200) { $('say').textContent = s === 404 ? 'الرمز مو صحيح.' : 'محاولات كثيرة. انتظر دقيقة.'; reset(); return; } }
    const [s] = await call('delete', {}); if (s !== 200) throw 0; try { localStorage.removeItem('taos-v1'); } catch {} $('f').hidden = $('b').hidden = true; $('who').textContent = ''; $('say').textContent = 'انحذف حسابك وكل بياناته.';
  } catch { $('say').textContent = 'ما انحذف. تأكد من النت وجرّب مرة ثانية.'; reset(); }
};
