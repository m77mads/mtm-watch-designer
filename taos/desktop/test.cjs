// يجرب النسخة المبنية كبرنامج: node build.mjs linux && xvfb-run -a sh -c 'openbox & sleep 1; node test.cjs [مجلد الصور]'   (يحتاج openbox و xdotool)
'use strict';
const { _electron } = require('playwright'), { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const exe = process.env.TAOS || path.join(__dirname, 'dist/Taos/Taos'), out = process.argv[2], data = fs.mkdtempSync(path.join(os.tmpdir(), 'taos-'));
const shot = (w, n) => out ? w.screenshot({ path: path.join(out, n + '.png') }) : 0;
async function launch() {
  const a = await _electron.launch({ executablePath: exe, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--user-data-dir=' + data] }), w = await a.firstWindow(), bad = [];
  w.on('pageerror', e => bad.push(e.message)); w.on('request', r => { if (!/^(app:\/\/taos\/|data:|blob:app:)/.test(r.url())) bad.push('برا: ' + r.url()); }); w.on('requestfailed', r => bad.push('طاح: ' + r.url()));
  w.on('console', m => { if (m.type() === 'error') bad.push(m.text()); });
  await w.waitForFunction(() => window.__taos && !document.getElementById('load'), null, { timeout: 60000, polling: 200 }); return { a, w, bad };
}
(async () => {
  let { a, w, bad } = await launch(); const main = f => a.evaluate(f), isFull = () => main(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen());
  assert.equal(await isFull(), true, 'تفتح ملء الشاشة'); await shot(w, 'desk-title');
  const t = await w.evaluate(() => ({ node: typeof require + typeof process, quit: document.getElementById('tQ').getClientRects().length, hi: __taos.S.hi && __taos.S.top !== false, api: Object.keys(DESK).sort().join() }));
  assert.deepEqual(t, { node: 'undefinedundefined', quit: 1, hi: true, api: 'full,quit,web' });
  // الصوت يشتغل بدون ولا ضغطة
  assert.equal(await w.evaluate(async () => { const c = new AudioContext(); await new Promise(r => setTimeout(r, 400)); return c.state; }), 'running', 'الصوت ينتظر ضغطة');
  // نقيس الفيزيا بدون رسم، لأن الرسم هني بالمعالج
  const v = await w.evaluate(() => { const t = __taos, o = t.R.render; t.R.render = () => {}; t.start(World.roadX(20) - 1.9, 20, 0); t.key.u = 1; for (let i = 0; i < 90; i++) t.tick(.033); t.key.u = 0; t.R.render = o; t.tick(.01); return t.phys.v.length(); }); assert(v > 5, 'ما تمشي ' + v); assert.equal(await w.evaluate(() => document.getElementById('gas').getClientRects().length), 0, 'أزرار اللمس على الكمبيوتر'); await shot(w, 'desk-drive');
  await w.evaluate(() => dispatchEvent(new Event('blur'))); assert.equal(await w.evaluate(() => document.getElementById('menu').hidden), false, 'توقف لما تطلع منها');
  await w.evaluate(() => { __taos.S.money = 77777; }); assert.deepEqual(await w.evaluate(() => ['top', 'hi', 'lo', 'hi'].map(k => { document.querySelector(`#menu [data-n=q] [data-k=${k}]`).click(); return World.sun.shadow.mapSize.x; })), [4096, 2048, 1024, 2048], 'الجودة تتغير'); await shot(w, 'desk-menu');
  // ضغطة كيبورد حقيقية من النظام، لأن ضغطات أداة الفحص ما تمر على البرنامج
  const key = k => execFileSync('xdotool', ['key', k]);
  const tog = async (want, how) => { await how(); for (let i = 0; i < 20 && await isFull() !== want; i++) await new Promise(r => setTimeout(r, 150)); assert.equal(await isFull(), want, 'ملء الشاشة'); };
  await tog(false, () => w.evaluate(() => document.querySelector('[data-pc=full]').click())); await tog(true, () => key('F11')); await tog(false, () => key('alt+Return'));
  // ولا موقع غريب ينفتح، والخصوصية تنفتح من ملفاتنا
  await w.evaluate(() => { window.open('https://example.com/'); location.href = 'https://example.com/'; }); await new Promise(r => setTimeout(r, 500)); assert.equal(a.windows().length, 1); assert.equal(new URL(w.url()).host, 'taos');
  const [pop] = await Promise.all([a.waitForEvent('window'), w.evaluate(() => { window.open('privacy.html'); })]); await pop.waitForFunction(() => /خصوصية/.test(document.body.innerText), null, { timeout: 8000 }); await pop.close();
  assert.equal(await w.evaluate(async () => (await fetch('/../../main.js').catch(() => ({ status: 404 }))).status), 404, 'ملفات البرنامج مكشوفة');
  assert.deepEqual(bad.filter(x => !/example\.com|404/.test(x)), []);
  const gone = new Promise(r => a.on('close', r)); await w.evaluate(() => { document.querySelector('[data-pc=quit]').click(); }).catch(() => {}); await gone;
  ({ a, w, bad } = await launch()); const again = await w.evaluate(() => [__taos.S.money, __taos.S.hi, __taos.S.top]); assert.deepEqual(again, [77777, true, false], 'الحفظ ' + again);
  assert.equal(await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen()), false, 'يتذكر وضع النافذة'); assert.deepEqual(bad, []); await a.close();
  fs.rmSync(data, { recursive: true, force: true }); console.log('all passed');
})().catch(e => { console.error('FAILED', e.message); process.exit(1); });
