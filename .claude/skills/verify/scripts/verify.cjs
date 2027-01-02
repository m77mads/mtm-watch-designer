#!/usr/bin/env node
/*
 * Local checks for the Maalik site. Usage:
 *   node .claude/skills/verify/scripts/verify.cjs [--root DIR] [--out DIR] [--only static,pages,studio,designer,nakhla,teardown,taos] [--part 1/3]
 *
 * Safe by construction: serves the working tree on 127.0.0.1 and gives the browser no route to
 * anything else, so the live Meta pixel, WhatsApp and the published site are never contacted.
 * Exit code: 0 all passed, 1 a check failed, 2 the run itself broke.
 */
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : d; };
const ROOT = path.resolve(arg('root', path.join(__dirname, '../../../..')));
const OUT = path.resolve(arg('out', fs.mkdtempSync(path.join(os.tmpdir(), 'maalik-verify-'))));
const ONLY = arg('only', '').split(',').filter(Boolean);
fs.mkdirSync(OUT, { recursive: true });

const WA = '96599395020';
const PAGES = ['index.html', 'designer.html', 'nakhla-naqa.html'];
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const results = [];
let seen = 0; const PART = arg('part', '').split('/').map(Number);   // --part 1/3: every third check, so parts can run side by side
async function check(name, fn) {
  if (PART[1] && seen++ % PART[1] !== PART[0] - 1) return;
  try { const ev = await fn(); results.push({ ok: true, name }); console.log('PASS  ' + name + (ev ? '  [' + ev + ']' : '')); }
  catch (e) { const m = String(e.message || e).split('\n')[0]; results.push({ ok: false, name, m }); console.log('FAIL  ' + name + '\n      ' + m); }
}
function eq(a, b, what) { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error(what + ': got ' + x + ', expected ' + y); }
function yes(v, what) { if (!v) throw new Error(what); }

/* ---------- local server ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.css': 'text/css', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  if (p === '/api/me') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end('{}'); }   // taos without its server: guest play
  if (p === '/favicon.ico') { r.writeHead(204); return r.end(); }
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
});

let browser, BASE;
const blocked = {};
async function open(url, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', acceptDownloads: true, ...opts });
  await ctx.route('**/*', (rt) => {
    const u = new URL(rt.request().url());
    if (u.origin === BASE || u.protocol === 'data:' || u.protocol === 'blob:') return rt.continue();
    blocked[u.host] = (blocked[u.host] || 0) + 1;
    return rt.abort();
  });
  // maalik.js wraps window.open, so its tracking still runs on top of this recorder
  await ctx.addInitScript(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }; });
  const page = await ctx.newPage();
  page.problems = [];
  page.on('pageerror', (e) => page.problems.push('JS error: ' + e.message));
  page.on('response', (r) => { if (r.url().startsWith(BASE) && r.status() >= 400) page.problems.push(r.status() + ' ' + r.url()); });
  await page.goto(BASE + '/' + url, { waitUntil: 'load' });
  return page;
}
const done = (page) => page.context().close();
const events = (page, name) => page.evaluate((n) => (window.fbq ? fbq.queue : []).map((a) => [].slice.call(a)).filter((a) => a[1] === n), name);
async function message(page) {
  const urls = await page.evaluate(() => window.__opened);
  yes(urls.length, 'no WhatsApp window was opened');
  const u = new URL(urls[urls.length - 1]);
  eq(u.host + u.pathname, 'wa.me/' + WA, 'WhatsApp target');
  return u.searchParams.get('text');
}
const has = (msg, parts) => parts.forEach((p) => yes(msg.includes(p), 'message is missing "' + p + '": ' + JSON.stringify(msg)));
const pngSize = (f) => { const b = fs.readFileSync(f); eq(b.toString('latin1', 1, 4), 'PNG', 'file type'); return b.readUInt32BE(16) + 'x' + b.readUInt32BE(20); };
async function download(page, sel, name) {
  const [d] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click(sel)]);
  const f = path.join(OUT, name); await d.saveAs(f); return { f, suggested: d.suggestedFilename() };
}

const suites = {
  async static() {
    await check('static: every local link, image and script exists, and #anchors resolve', () => {
      let n = 0;
      for (const p of [...PAGES, 'MTM_Watch_Designer.html']) {
        const h = read(p).replace(/<script(?![^>]*src)[\s\S]*?<\/script>/g, '');
        for (const m of h.matchAll(/(?:href|src)="([^"]+)"/g)) {
          if (/^(https?:|data:|tel:|mailto:)/.test(m[1])) continue;
          const [file, hash] = m[1].split('#');
          const t = file === '' ? p : file === './' ? 'index.html' : file.split('?')[0];
          yes(fs.existsSync(path.join(ROOT, t)), p + ' points at missing ' + m[1]);
          if (hash) yes(read(t).includes('id="' + hash + '"'), p + ' points at missing anchor ' + m[1]);
          n++;
        }
      }
      return n + ' links';
    });
    await check('static: one WhatsApp number everywhere', () => {
      let n = 0;
      for (const p of PAGES) for (const m of read(p).matchAll(/wa\.me\/(\d+)|WA = '(\d+)'/g)) { eq(m[1] || m[2], WA, p); n++; }
      return n + ' places';
    });
    await check('static: structured data parses and maalik.js loads once per page', () => {
      for (const p of PAGES) {
        const h = read(p);
        for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
        eq((h.match(/src="maalik\.js"/g) || []).length, 1, p + ' maalik.js count');
      }
    });
    await check('static: link-preview images exist in the project', () => {
      for (const p of PAGES) { const m = read(p).match(/og:image" content="[^"]*mtm-watch-designer\/([^"]+)"/); if (m) yes(fs.existsSync(path.join(ROOT, m[1])), p + ': missing ' + m[1]); }
    });
  },

  async pages() {
    for (const [label, vp] of [['desktop', { width: 1280, height: 900 }], ['phone', { width: 360, height: 740 }]])
      for (const p of PAGES)
        await check(`pages: ${p} on ${label}: no errors, broken images or sideways scroll`, async () => {
          const page = await open(p, { viewport: vp, hasTouch: label === 'phone', isMobile: label === 'phone' });
          await page.waitForTimeout(300);
          const views = p === 'designer.html' ? ['landing', 'editor'] : [''];
          for (const v of views) {
            if (v) await page.evaluate((x) => goPage(x), v);
            const r = await page.evaluate(() => ({
              over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
              bad: [...document.images].filter((i) => !i.complete || !i.naturalWidth).map((i) => i.alt),
            }));
            await page.screenshot({ path: path.join(OUT, `${p.replace('.html', '')}${v && '-' + v}-${label}.png`), fullPage: true });
            yes(r.over <= 1, (v || p) + ' scrolls sideways by ' + r.over + 'px'); eq(r.bad, [], 'broken images');
          }
          eq(page.problems, [], 'problems'); await done(page);
        });
    await check('pages: old MTM_Watch_Designer.html link lands on the designer', async () => {
      const page = await open('MTM_Watch_Designer.html');
      await page.waitForURL('**/designer.html', { timeout: 5000 }); await done(page);
    });
  },

  async studio() {
    await check('studio: the phone number reads left to right on an Arabic page', async () => {
      const page = await open('index.html');
      eq(await page.evaluate(() => { const a = [...document.querySelectorAll('a')].filter((x) => /^\+965/.test(x.textContent.trim())); return a.map((x) => getComputedStyle(x).direction); }), ['ltr'], 'direction'); await done(page);
    });
    await check('studio: every shape, strap, dial and movement combination renders and matches its summary', async () => {
      const page = await open('index.html');
      const r = await page.evaluate(() => {
        const q = (s) => [...document.querySelectorAll(s)], seen = new Set(), bad = []; let n = 0;
        for (const a of q('#shapes button')) for (const b of q('#straps button')) for (const c of q('#dials button')) for (const d of q('#movements button')) {
          [a, b, c, d].forEach((x) => x.click()); n++;
          const svg = document.getElementById('preview').innerHTML, sum = document.getElementById('sum').textContent;
          const want = [a.querySelector('span').textContent, b.querySelector('span').textContent, c.title, d.querySelector('span').textContent];
          if (/NaN|undefined/.test(svg + sum) || want.some((w) => !sum.includes(w)) || q('.studio [aria-pressed=true]').length !== 4) bad.push(want.join('/') + ' => ' + sum);
          seen.add(svg);
        }
        return { n, drawings: seen.size, bad: bad.slice(0, 3), want: q('#shapes button').length * q('#straps button').length * q('#dials button').length };
      });
      eq(r.bad, [], 'wrong combinations'); yes(r.n > 1, 'no options found'); eq(r.drawings, r.want, 'distinct drawings'); eq(page.problems, [], 'problems');
      await done(page); return r.n + ' combinations, ' + r.drawings + ' distinct drawings';
    });
    await check('studio: booking sends the chosen design, the notes intact, and a link that reopens it', async () => {
      const page = await open('index.html');
      await page.click('#shapes button:nth-child(3)'); await page.click('#straps button[data-v=leather]');
      await page.click('#dials button:nth-child(7)'); await page.click('#movements button[data-v=quartz]');
      await page.fill('#nm', ' أم فهد '); await page.fill('#idea', 'هدية 50% & "فهد" #1 + <b>🎁</b>');
      const sum = await page.textContent('#sum');
      await page.click('#bookBtn');
      const msg = await message(page);
      has(msg, ['— أم فهد\n', 'تصميم ٣', 'السوار: جلد', 'المينا: عنابي', 'المكينة: كوارتز', 'الفكرة: هدية 50% & "فهد" #1 + <b>🎁</b>\n']);
      const link = msg.match(/https?:\S+/)[0]; yes(link.startsWith(BASE), 'design link: ' + link);
      const again = await open(link.slice(BASE.length + 1));
      eq(await again.textContent('#sum'), sum, 'design after reopening the link');
      await again.waitForTimeout(1500);
      yes(await again.evaluate(() => scrollY > 100), 'link did not scroll to the studio');
      await done(again); await done(page); return sum;
    });
    await check('studio: booking with nothing filled in leaves no empty lines', async () => {
      const page = await open('index.html'); await page.fill('#nm', '   '); await page.click('#bookBtn');
      const msg = await message(page);
      yes(!/الفكرة|—|undefined|null/.test(msg), 'unexpected text: ' + msg); has(msg, ['تصميم ١', 'ستيل', 'أسود', 'أوتوماتيك']); await done(page);
    });
    await check('studio: broken or tampered design links fall back to the default design', async () => {
      const bad = ['?s=99&st=gold&d=99&m=x', '?s=&st=&d=&m=', '?s=abc&d=-1', '?d=1.5&s=0', '?s=%3Cscript%3E&d=length'];
      for (const q of bad) {
        const page = await open('index.html' + q);
        const t = await page.textContent('#sum'); has(t, ['تصميم ١', 'ستيل', 'أسود', 'أوتوماتيك']); eq(page.problems, [], q); await done(page);
      }
      return bad.length + ' links';
    });
    await check('studio: saving gives a 1080x1350 image that follows the design', async () => {
      const page = await open('index.html');
      const a = await download(page, '#saveBtn', 'studio-save-1.png');
      eq(a.suggested, 'maalik-design.png', 'file name'); eq(pngSize(a.f), '1080x1350', 'size');
      await page.click('#shapes button:nth-child(4)'); await page.click('#dials button:nth-child(4)');
      const b = await download(page, '#saveBtn', 'studio-save-2.png');
      yes(!fs.readFileSync(a.f).equals(fs.readFileSync(b.f)), 'image did not change with the design'); await done(page);
    });
    await check('studio: on phones that support it, saving opens the share sheet, and cancelling is harmless', async () => {
      const page = await open('index.html');
      await page.evaluate(() => { navigator.canShare = () => true; navigator.share = (d) => { window.__shared = [d.files[0].type, d.text]; return Promise.reject(new Error('cancelled')); }; });
      await page.click('#saveBtn'); await page.waitForFunction(() => window.__shared);
      const s = await page.evaluate(() => window.__shared); eq(s[0], 'image/png', 'shared type'); yes(s[1].includes('?s=1'), 'shared link');
      await page.waitForTimeout(100); eq(page.problems, [], 'problems'); await done(page);
    });
    await check('studio: tracking counts one Lead per contact and one CustomizeProduct per visit', async () => {
      for (const first of ['#shapes', '#straps', '#dials', '#movements']) {
        const page = await open('index.html');
        await page.click(first + ' button:nth-child(2)'); eq((await events(page, 'CustomizeProduct')).length, 1, 'CustomizeProduct after ' + first);
        await page.click('#dials button:nth-child(3)'); eq((await events(page, 'CustomizeProduct')).length, 1, 'CustomizeProduct after a second choice');
        eq((await events(page, 'Lead')).length, 0, 'Lead before contact');
        await page.click('#bookBtn'); const l = await events(page, 'Lead'); eq(l.length, 1, 'Lead after booking'); eq(l[0][2].brand, 'maalik', 'brand');
        await page.click('.hero a[href*="wa.me"]'); eq((await events(page, 'Lead')).length, 2, 'Lead after the direct link'); await done(page);
      }
    });
  },

  async designer() {
    const editor = async () => { const p = await open('designer.html'); await p.click('#landing .btn-cta >> nth=0'); await p.waitForTimeout(600); return p; };
    const shot = (p) => p.evaluate(() => document.getElementById('watchCanvas').toDataURL());
    const png = await (async () => { const p = await open('designer.html'); const u = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 80; c.height = 40; const x = c.getContext('2d'); x.fillStyle = '#f0f'; x.fillRect(0, 0, 80, 40); return c.toDataURL(); }); await done(p); return { name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from(u.split(',')[1], 'base64') }; })();

    await check('designer: the number of steps promised matches the steps shown', async () => {
      const p = await open('designer.html');
      const r = await p.evaluate(() => [document.querySelector('.steps-sec .sec-title').textContent.trim()[0], document.querySelectorAll('.scard').length]);
      eq('٠١٢٣٤٥٦٧٨٩'.indexOf(r[0]), r[1], 'steps in the title against cards'); await done(p);
    });
    await check('designer: both watches and every dial colour redraw the preview', async () => {
      const p = await editor(); const seen = new Set(); let n = 0;
      for (const o of ['#opt1', '#opt2']) { await p.click(o); for (const b of await p.$$('.cbtn')) { await b.click(); seen.add(await shot(p)); n++; } }
      eq(seen.size, n, 'distinct previews'); eq(p.problems, [], 'problems'); await done(p); return n + ' previews';
    });
    await check('designer: the dial colour fills the blank dial in the photo, and only that', async () => {
      const p = await editor(); const ev = [];
      for (const i of [1, 2]) {
        const r = await p.evaluate((i) => {
          const px = (c) => { S.dialColor = c; draw(); return ctx.getImageData(0, 0, CW, CH).data; };
          selWatch(i); const photo = px('transparent'), a = px('#ff0000'), b = px('#0000ff');
          let x0 = CW, x1 = 0, y0 = CH, y1 = 0, n = 0, offDial = 0;
          for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const k = (y * CW + x) * 4; if (Math.abs(a[k] - b[k]) > 40) { n++; if (photo[k] < 150) offDial++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
          // walk out from the middle of the fill to where the photo's blank dial really ends
          const mx = (x0 + x1) >> 1, my = (y0 + y1) >> 1, run = (dx, dy) => { let x = mx, y = my, s = 0; while (x > 0 && y > 0 && x < CW && y < CH && photo[(y * CW + x) * 4] > 165) { x += dx; y += dy; s++; } return s; };
          return { off: offDial / n, w: (x1 - x0) / (run(1, 0) + run(-1, 0)), h: (y1 - y0) / (run(0, 1) + run(0, -1)), round: (run(1, 0) + run(-1, 0)) / (run(0, 1) + run(0, -1)) };
        }, i);
        yes(r.off < 0.02, `watch ${i}: ${Math.round(r.off * 100)}% of the colour is on the case or strap`);
        yes(Math.abs(r.w - 1) < 0.06 && Math.abs(r.h - 1) < 0.06, `watch ${i}: colour covers ${r.w.toFixed(2)} of the dial width and ${r.h.toFixed(2)} of its height`);
        if (i === 2) yes(Math.abs(r.round - 1) < 0.06, 'the round watch is stretched, width/height ' + r.round.toFixed(2));
        ev.push(`watch ${i} width ${r.w.toFixed(2)} height ${r.h.toFixed(2)}`);
      }
      await done(p); return ev.join(', ');
    });
    await check('designer: text can be written, styled, dragged and cleared', async () => {
      const p = await editor(); const empty = await shot(p);
      await p.fill('#textInput', 'فهد ٢٠٢٦'); const a = await shot(p); yes(a !== empty, 'text did not draw');
      await p.click('.tclr >> nth=1'); const b = await shot(p); yes(b !== a, 'colour did not change');
      await p.fill('#fontSz', '50'); yes(await shot(p) !== b, 'size did not change');
      await p.locator('#watchCanvas').scrollIntoViewIfNeeded();
      const box = await p.locator('#watchCanvas').boundingBox(), from = await p.evaluate(() => [TO.x, TO.y]);
      const at = (x, y) => [box.x + x * box.width / 500, box.y + y * box.height / 620];
      await p.mouse.move(...at(...from)); await p.mouse.down(); await p.mouse.move(...at(from[0] + 40, from[1] + 60), { steps: 4 }); await p.mouse.up();
      const to = await p.evaluate(() => [TO.x, TO.y]); yes(Math.abs(to[0] - from[0] - 40) < 2 && Math.abs(to[1] - from[1] - 60) < 2, 'drag moved to ' + to);
      await p.fill('#textInput', ''); eq(await shot(p) === empty, true, 'clean preview after clearing'); await done(p);
    });
    await check('designer: a logo can be added, resized, removed, then the same file added again', async () => {
      const p = await editor(), up = 'input[type=file]'; const ready = () => p.waitForFunction(() => IO.vis, null, { timeout: 3000 }).catch(() => { throw new Error('logo did not appear'); });
      await p.setInputFiles(up, { name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('no') }); await p.waitForTimeout(200); eq(await p.evaluate(() => IO.vis), false, 'a text file was accepted');
      await p.setInputFiles(up, png); await ready(); eq(await p.evaluate(() => [IO.w, IO.h]), [100, 50], 'logo size keeps its ratio');
      await p.fill('#imgSz', '200'); eq(await p.evaluate(() => [IO.w, IO.h]), [200, 100], 'after the slider');
      await p.click('.lbtn.rm'); eq(await p.evaluate(() => IO.vis), false, 'after removing');
      // a browser only fires "change" when the field's value differs, so it must be empty again
      eq(await p.evaluate(() => document.querySelector('input[type=file]').value), '', 'upload field after removing (the same file cannot be picked again)');
      await p.setInputFiles(up, png); await ready(); eq(p.problems, [], 'problems'); await done(p);
    });
    await check('designer: download is a clean PNG without the drag handles', async () => {
      const p = await editor(); await p.fill('#textInput', 'فهد'); const withHandles = Buffer.from((await shot(p)).split(',')[1], 'base64');
      const d = await download(p, '#editor .btn-out', 'designer-save.png'); eq(pngSize(d.f), '500x620', 'size');
      yes(!fs.readFileSync(d.f).equals(withHandles), 'handles are in the image'); await done(p);
    });
    await check('designer: WhatsApp request carries the design and counts one Lead', async () => {
      const p = await editor(); await p.click('#opt2'); await p.click('.cbtn >> nth=2'); await p.fill('#textInput', 'فهد & 50%');
      await p.click('#editor .btn-gold'); has(await message(p), ['الثماني الرياضي', 'عنابي قطري', 'النص: فهد & 50%']); eq((await events(p, 'Lead')).length, 1, 'Lead'); await done(p);
    });
  },

  async nakhla() {
    const file = 'nakhla-naqa.html', sent = (p) => p.isVisible('#nqOk');
    await check('nakhla: missing, short or non-numeric phone is refused with a message', async () => {
      const p = await open(file);
      for (const v of ['', '1234567', 'abcdefgh', '٩٩٣٩']) { await p.fill('#nqPhone', v); await p.click('#nqf .btn'); yes(await p.isVisible('#nqErr'), 'no error for "' + v + '"'); yes(!(await sent(p)), 'sent with "' + v + '"'); }
      eq(await p.evaluate(() => __opened.length), 0, 'windows opened'); eq((await events(p, 'Lead')).length, 0, 'Lead'); await done(p);
    });
    await check('nakhla: every version, strap and customisation reaches the message', async () => {
      const p = await open(file);
      const g = (n) => p.$$eval(`input[name="contact[${n}]"]`, (l) => l.map((i) => i.value)); let n = 0;
      const [ms, ss, cs] = [await g('الإصدار'), await g('السوار'), await g('التخصيص')];
      for (const m of ms) for (const s of ss) for (const c of cs) {
        await p.reload(); for (const v of [m, s, c]) await p.click(`label:has(input[value="${v}"])`);
        eq(await p.isVisible('#nqEng'), c === 'إضافة اسم', 'name field'); eq(await p.isVisible('#nqIdea'), c === 'تصميم خاص', 'idea field');
        has(await p.textContent('#nqSum'), [m, s]);
        if (c === 'إضافة اسم') await p.fill('#nqEng', 'فهد & نورة'); if (c === 'تصميم خاص') await p.fill('#nqIdea', 'سطر\nسطرين');
        await p.fill('#nqName', 'سارة'); await p.fill('#nqPhone', '+٩٦٥ ۹۹۳۹-٥٠٢٠'); await p.press('#nqPhone', 'Enter');
        has(await message(p), [m, 'السوار: ' + s, 'التخصيص: ' + c, 'الاسم: سارة', 'الواتساب: +96599395020', ...(c === 'إضافة اسم' ? ['فهد & نورة'] : c === 'تصميم خاص' ? ['سطر\nسطرين'] : [])]);
        yes(await sent(p), 'no confirmation'); eq((await events(p, 'Lead')).length, 1, 'Lead'); n++;
      }
      eq(p.problems, [], 'problems'); await done(p); return n + ' combinations';
    });
  },

  async teardown() {
    await check('teardown: interactive page runs offline and takes the watch apart and back', async () => {
      const p = await open('teardown/watch-teardown.html'); await p.waitForSelector('.ui .chip', { timeout: 60000 });
      const off = () => p.locator('.chip.off').count(), btn = (n) => p.evaluate((i) => document.querySelectorAll('.ui .btn')[i].click(), n);
      const total = await p.locator('.chip').count(); eq(await off(), 0, 'parts off at start');
      await btn(0); eq(await off(), 1, 'after one step'); await btn(1); eq(await off(), 0, 'after undo');
      await btn(2); eq(await off(), total, 'after taking all off'); yes(await p.locator('.ui .btn').first().isDisabled(), 'next should be disabled'); await btn(2); eq(await off(), 0, 'after refitting');
      await p.screenshot({ path: path.join(OUT, 'teardown.png'), timeout: 60000 }); eq(p.problems, [], 'problems'); await done(p); return total + ' parts';
    });
  },
  async taos() {
    const game = async (o) => { const p = await open('taos/public/index.html', { viewport: { width: 844, height: 390 }, ...o }); await p.waitForFunction(() => window.__taos && !document.getElementById('load'), null, { timeout: 60000, polling: 200 }); await p.evaluate(() => { window.DRAW = __taos.R.render; __taos.R.render = () => {}; }); return p; };
    await check('taos: start, get stuck, dig out, climb a dune and get paid', async () => {
      const p = await game(); await p.click('#tGo'); await p.waitForFunction(() => __taos.mode === 'drive', null, { polling: 100 });
      const r = await p.evaluate(() => {
        const t = __taos, q = () => t.phys, run = (n) => { for (let i = 0; i < n; i++) t.tick(.033); }; t.start(150, 90, 1); q().psi = q().psiT = 35; q().drive = '2H'; t.key.u = 1; run(400); const stuck = !document.getElementById('dig').hidden; t.key.u = 0;
        for (let i = 0; i < 5; i++) document.getElementById('dig').click(); const sink = q().sink;
        const k = World.PEAKS[0], m = t.S.money; t.start(115, 69, Math.atan2(k.x, k.z)); q().psi = q().psiT = 12; q().drive = '4H'; t.key.u = 1;
        for (let i = 0; i < 1200 && !t.S.done[0]; i++) { const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q().q); let e = Math.atan2(k.x - q().p.x, k.z - q().p.z) - Math.atan2(f.x, f.z); e = Math.atan2(Math.sin(e), Math.cos(e)); t.key.l = e > .05; t.key.r = e < -.05; t.tick(.033); }
        return { stuck, sink, paid: t.S.money - m, saved: JSON.parse(localStorage['taos-v1']).done[0] };
      });
      yes(r.stuck, 'dig button did not appear at 35 psi in 2H'); eq(r.sink, 0, 'sink after digging'); yes(r.paid >= 10000, 'dune reward was ' + r.paid); eq(r.saved, 1, 'saved progress'); eq(p.problems, [], 'problems'); await done(p); return '+' + r.paid + ' points';
    });
    await check('taos: workshop takes the price, adds the power and runs the dyno', async () => {
      const p = await game(); await p.click('#tGa'); await p.waitForFunction(() => __taos.mode === 'garage', null, { polling: 100 }); await p.click('[data-i=filter]'); eq(await p.textContent('#ghp'), '294', 'hp'); eq(await p.textContent('#gcash'), '21,000', 'cash');
      await p.click('[data-i=turbo]'); eq(await p.textContent('#ghp'), '294', 'hp after a part that costs too much'); await p.click('#dy'); await p.evaluate(() => { for (let i = 0; i < 320; i++) __taos.tick(.033); }); yes(/29[34] حصان/.test(await p.textContent('#msg')), 'dyno result: ' + await p.textContent('#msg')); eq(p.problems, [], 'problems'); await done(p);
    });
    await check('taos: boards, winch and a friend each free a stuck car', async () => {
      const p = await game(), out = []; for (const id of ['tBrd', 'tWin', 'tTow']) {
        await p.evaluate(() => { const t = __taos; t.start(150, 90, 1); t.phys.psi = t.phys.psiT = 35; t.phys.drive = '2H'; t.key.u = 1; for (let i = 0; i < 400; i++) t.tick(.033); t.key.u = 0; t.tick(.033); }); yes(await p.isVisible('#rec'), 'no recovery choices'); await p.click('#' + id); if (id === 'tTow') await p.waitForFunction(() => Play.tool, null, { polling: 50 });
        const r = await p.evaluate((id) => { const t = __taos, a = t.phys.p.clone(), s = t.phys.sink; t.key.u = id === 'tWin' ? 0 : .35; for (let i = 0; i < 420; i++) t.tick(.033); t.key.u = 0; return { s, e: t.phys.sink, m: a.distanceTo(t.phys.p) }; }, id); yes(r.s > .5 && r.e < .2 && r.m > 2, id + ': ' + JSON.stringify(r)); out.push(id + ' ' + r.m.toFixed(0) + 'm'); }
      eq(p.problems, [], 'problems'); await done(p); return out.join(', ');
    });
    await check('taos: a race against the crew up the mountain trail ends with a result and a prize', async () => {
      const p = await game(); await p.click('#tGo'); await p.waitForFunction(() => __taos.mode === 'drive', null, { polling: 100 }); await p.click('#bMenu'); await p.click('[data-tab=race]'); await p.click('[data-race=trail]'); await p.waitForFunction(() => Play.race, null, { polling: 50 });
      const r = await p.evaluate(() => { const t = __taos, pa = Play.TRACKS.trail.path, m = t.S.money; let i = 1, n = 0; for (; n < 8000 && !Play.race.done; n++) { const P = t.phys, f = new THREE.Vector3(0, 0, 1).applyQuaternion(P.q); while (i < pa.length - 1 && Math.hypot(pa[i][0] - P.p.x, pa[i][1] - P.p.z) < 9) i++; let e = Math.atan2(pa[i][0] - P.p.x, pa[i][1] - P.p.z) - Math.atan2(f.x, f.z); e = Math.atan2(Math.sin(e), Math.cos(e)); const w = Math.max(5, 15 * (1 - Math.abs(e) * .75)); t.key.l = e > .06; t.key.r = e < -.06; t.key.u = P.vf < w ? 1 : 0; t.key.d = P.vf > w + 3 ? 1 : 0; t.tick(.033); } return { done: Play.race.done, el: Play.race.el, won: t.S.money - m, y: t.phys.p.y, best: t.S.rt.trail, place: Play.race.place, row: Play.race.out.findIndex((o) => o.me) + 1 }; });
      yes(r.done, 'did not reach the top: ' + JSON.stringify(r)); yes(r.y > 140, 'top height ' + r.y); yes(r.won > 0 && r.best > 60, 'prize/time: ' + JSON.stringify(r)); yes(await p.isVisible('#res'), 'no result panel'); eq(r.place, r.row, 'place in the heading against the list'); eq(p.problems, [], 'problems'); await p.screenshot({ path: path.join(OUT, 'taos-result.png') }); await done(p); return r.best + 's, +' + r.won;
    });
    await check('taos: guest play says where accounts work, policies open, and no outside request is made', async () => {
      const p = await game(); const before = JSON.stringify(blocked); await p.click('#tMe'); yes(/كضيف/.test(await p.textContent('#menu')), 'no guest note'); for (const f of ['privacy', 'terms', 'delete']) { const t = read('taos/public/' + f + '.html'); yes(/saqqarwargame@gmail\.com/.test(t) && /id="english"/.test(t), f + ' page is missing contact or English'); } eq(JSON.stringify(blocked), before, 'outside requests'); eq(p.problems, [], 'problems'); await done(p);
    });
    await check('taos: every car stands, brakes straight and carries no real maker name', async () => {
      const p = await game(); const r = await p.evaluate(() => { const H = World.height, N = World.normal, F = World.surf, o = []; World.height = () => 0; World.normal = (x, z, v) => v.set(0, 1, 0); World.surf = () => 1;
        for (const k in Car3D.SPECS) { const s = Car3D.SPECS[k], P = new Car3D.Phys(s, { hp: s.hp, grip: 1, spring: 1 }), I = { gas: 1, brake: 0, hand: 0, steer: 0 }; P.on = P.auto = true; P.gear = 1; P.drive = '2H'; P.psi = P.psiT = 35; P.place(0, 0, 0); for (let i = 0; i < 1800; i++) P.step(1 / 120, I); const v = P.vf, z = P.p.z; const x = P.p.x; I.gas = 0; I.brake = 1; let yaw = 0, n = 0; const d = new THREE.Vector3(); for (; P.vf > .5 && n < 2000; n++) { I.steer = n < 60 ? .04 : 0; P.step(1 / 120, I); d.set(0, 0, 1).applyQuaternion(P.q); yaw = Math.max(yaw, Math.abs(Math.atan2(d.x, d.z))); } o.push({ k, yaw, ar: s.ar, kmh: v * 3.6, g: v * v / 19.62 / (P.p.z - z), x, snd: !!Snd.ENG[s.snd] }); } World.height = H; World.normal = N; World.surf = F; return o; });
      yes(r.length >= 11, 'only ' + r.length + ' cars'); for (const c of r) yes(c.kmh > 95 && c.g > .6 && c.g < 1.1 && Math.abs(c.x) < .5 && c.yaw < .5 && c.snd, JSON.stringify(c)); eq(r.map((c) => c.k), JSON.parse(read('taos/server/cars.js').match(/\[.*\]/)[0]), 'server car list');
      const bad = /toyota|nissan|lexus|jeep|wrangler|patrol|safari|land ?cruiser|\bfj\b|ford|raptor|chevrolet|tahoe|gmc|yukon|mercedes|jetour|hilux|prado|تويوتا|نيسان|لكزس|باترول|سفاري|لاندكروزر|جمس|فورد|مرسيدس|هايلكس|برادو|ربع|شاص/i; for (const f of ['car.js', 'garage.js', 'play.js', 'traffic.js', 'audio.js', 'life.js', 'index.html', 'maps.js', 'plants.js']) { const m = read('taos/public/' + f).replace(/الربع|ربع ?ك/g, '').replace(f === 'maps.js' ? /\bsafari\b|السفاري/g : /$^/, '').match(bad); /* السفاري اسم مكان في الخرايط، وممنوع اسم سيارة */ yes(!m, f + ' names ' + (m && m[0])); } eq(p.problems, [], 'problems'); await done(p); return r.length + ' cars, turn under braking up to ' + Math.max(...r.map((c) => c.yaw)).toFixed(2);
    });
    await check('taos: dawn to night all load, and traffic stops when hit or blocked', async () => {
      const p = await game(); const r = await p.evaluate(() => { const t = __taos, o = []; for (const k in World.TIMES) { t.S.time = k; t.start(World.roadX(40) - 1.5, 40, 0); t.tick(.033); o.push(k); } const c = Traffic.cars[0]; t.start(World.roadX(0) - 1.9, 0, 0); for (let i = 0; i < 9; i++) t.tick(.033); c.dir = 1; c.halt = c.ox = 0; c.z = -5; c.s = 20; let low = 99, mv = 0; for (let i = 0; i < 40; i++) { t.tick(.033); low = Math.min(low, c.s); mv = Math.max(mv, t.phys.v.length()); } return { o, low, mv }; });
      eq(r.o, ['dawn', 'day', 'asr', 'sunset', 'night'], 'times'); yes(r.low < 1 && r.mv > 2, 'crash: ' + JSON.stringify(r)); eq(p.problems, [], 'problems'); await done(p);
    });
    await check('taos: a car can be looked at before it is bought, and leaving gives the old one back', async () => {
      const p = await game(); await p.evaluate(() => { __taos.S.money = 200000; __taos.garage(); }); const car = () => p.evaluate(() => [__taos.S.car, __taos.mdl.spec.ar, __taos.S.money]); await p.click('[data-t=cars]'); await p.click('[data-v=retro]'); eq(await car(), ['fatk', 'الطربوش', 200000], 'preview'); eq(await p.textContent('#ghp'), '260', 'hp shown');
      await p.click('[data-t=eng]'); eq(await car(), ['fatk', 'الشامخ', 200000], 'back'); await p.click('[data-t=cars]'); await p.click('[data-v=retro]'); await p.click('[data-v=retro]'); eq(await car(), ['retro', 'الطربوش', 105000], 'bought'); eq(p.problems, [], 'problems'); await done(p);
    });
    await check('taos: each engine has its own sound, clean and loud enough on a phone speaker', async () => {
      const p = await game(); const r = await p.evaluate(async () => { window.requestAnimationFrame = () => 0; await new Promise((f) => setTimeout(f, 100)); const o = {}; for (const k in Snd.ENG) { const c = new OfflineAudioContext(1, 66150, 22050); Snd.start(c); const R = Math.random; Math.random = () => .5; Snd.engine({ snd: k, rpm: 3000, thr: .8, on: true, speed: 10, boost: 0, sand: 0, road: 0, exh: 0 }); Math.random = R; const b = (await c.startRendering()).getChannelData(0).subarray(22050); let e = 0, h = 0, y = 0, pk = 0; const a = Math.exp(-2 * Math.PI * 350 / 22050); let px = 0; for (const x of b) { y = a * (y + x - px); px = x; e += x * x; h += y * y; pk = Math.max(pk, Math.abs(x)); } const f = Snd.ENG[k].c * 25, g = (w) => { let s = 0, q = 0; b.forEach((x, i) => { s += x * Math.cos(w * i); q += x * Math.sin(w * i); }); return Math.hypot(s, q) / b.length; }, W = 2 * Math.PI / 22050; o[k] = { rms: Math.sqrt(e / b.length), hi: h / e, pk, tone: g(f * W) / g(f * 1.13 * W), sig: [2, 3, 4, 6, 8, 9, 12].map((n) => g(n * 25 * W)) }; } return o; });
      for (const k in r) yes(r[k].rms > .035 && r[k].pk <= 1 && r[k].hi > .06 && r[k].tone > 4, k + ' ' + JSON.stringify(r[k])); const ks = Object.keys(r), av = ks.reduce((q, k) => q + r[k].hi, 0) / ks.length; yes(av > .28, 'too little above 350 Hz for a phone speaker: ' + av.toFixed(2)); for (const a of ks) for (const b of ks) if (a < b) { const n = (v) => v.map((x) => x / Math.hypot(...v)), A = n(r[a].sig), B = n(r[b].sig), d = Math.hypot(...A.map((x, i) => x - B[i])); yes(d > .1, a + ' and ' + b + ' sound alike: ' + d.toFixed(3)); } eq(p.problems, [], 'problems'); await done(p); return ks.length + ' engines, above 350 Hz ' + ks.map((k) => Math.round(r[k].hi * 100) + '%').join(' ');
    });
    await check('taos: a player picks the engine sound, tone, pitch and loudness, and it is kept', async () => {
      const p = await game(); await p.evaluate(() => { __taos.start(150, 90, 1); __taos.menu('snd'); }); const pick = async (n, k) => { await p.click(`#menu [data-n=${n}] [data-k="${k}"]`); return p.evaluate(([n, k]) => document.querySelector(`#menu [data-n=${n}] [data-k="${k}"]`).className, [n, k]); };
      for (const [n, k] of [['es', 'ev'], ['tone', 'soft'], ['p', '0']]) eq(await pick(n, k), 'on', n); const step = async (n, d, t) => { for (let i = 0; i < t; i++) await p.click(`#menu [data-n=${n}] button:${d > 0 ? 'last' : 'first'}-of-type`); }; await step('fx', 1, 3); await step('env', -1, 7); await step('eng', -1, 4); eq(await p.evaluate(() => { let g; const f = Snd.engine; Snd.engine = (d) => { g = d; }; __taos.tick(.033); const a = [g.snd, g.rpm > 500]; for (let i = 0; i < 90; i++) __taos.tick(.033); const b = g.rpm; Snd.engine = f; return [...a, b, Snd.mix.tone, Snd.mix.pitch, Snd.mix.eng, Snd.mix.env, Snd.mix.fx]; }), ['ev', true, 0, 'soft', .8, .3, 0, 1], 'what plays'); await p.screenshot({ path: path.join(OUT, 'taos-sound.png') });
      eq(await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('taos-v1')); __taos.setCar('salon'); let g; const f = Snd.engine; Snd.engine = (d) => { g = d; }; __taos.tick(.033); document.getElementById('menu').hidden = true; __taos.tick(.033); Snd.engine = f; __taos.setCar('fatk'); return [s.es.fatk, s.au.tone, g.snd]; }), ['ev', 'soft', 'v8'], 'kept, and only for that car');
      eq(await p.evaluate(() => { const q = []; __taos.menu('snd'); const c = (k) => document.querySelector(`#menu [data-n=all] [data-k="${k}"]`).click(), on = () => document.getElementById('bSnd').classList.contains('on'); c(0); q.push(on(), JSON.parse(localStorage.getItem('taos-v1')).au.all); document.getElementById('bSnd').click(); q.push(on()); return q; }), [false, 0, true], 'sound off and on');
      const r = await p.evaluate(async () => { window.requestAnimationFrame = () => 0; await new Promise((f) => setTimeout(f, 100)); const run = async (m) => { const c = new OfflineAudioContext(1, 66150, 22050); Snd.tune(Object.assign({ tone: 'norm', pitch: 1, eng: 1, env: 1, fx: 1 }, m)); Snd.start(c); const R = Math.random; Math.random = () => .5; Snd.engine({ snd: 'v8', rpm: 3000, thr: .8, on: true, speed: 10, boost: 0, sand: 0, road: 0, exh: 0 }); Math.random = R; const b = (await c.startRendering()).getChannelData(0).subarray(22050); let e = 0, h = 0, y = 0, px = 0, pk = 0; const a = Math.exp(-2 * Math.PI * 900 / 22050); for (const x of b) { y = a * (y + x - px); px = x; e += x * x; h += y * y; pk = Math.max(pk, Math.abs(x)); } const g = (q) => { let s = 0, t = 0; b.forEach((x, i) => { s += x * Math.cos(2 * Math.PI * q * i / 22050); t += x * Math.sin(2 * Math.PI * q * i / 22050); }); return Math.hypot(s, t) / b.length; }; return { rms: Math.sqrt(e / b.length), sharp: h / e, pk, at200: g(200), at160: g(160) }; }; return { n: await run({}), soft: await run({ tone: 'soft' }), hard: await run({ tone: 'hard' }), low: await run({ pitch: .8 }), quiet: await run({ eng: .35 }), off: await run({ eng: 0, env: 0 }) }; });
      yes(r.soft.sharp < r.n.sharp * .7 && r.hard.sharp > r.n.sharp * 1.1 && r.low.at160 > r.low.at200 * 3 && r.n.at200 > r.n.at160 * 3 && r.quiet.rms < r.n.rms * .6 && r.off.rms < .001 && r.hard.pk <= 1 && r.soft.rms > .03, 'heard: ' + JSON.stringify(r)); eq(p.problems, [], 'problems'); await done(p); return 'sharpness soft/normal/rough ' + [r.soft, r.n, r.hard].map((x) => Math.round(x.sharp * 100) + '%').join(' ');
    });
    await check('taos: sharp on a phone that reports few cores, and the sharpness follows the speed both ways', async () => {
      const p = await game({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }); const r = await p.evaluate(() => {
        const t = __taos, P = () => +t.R.getPixelRatio().toFixed(2), o = { lite: !t.S.hi, start: P() }; const run = (n, f) => { for (let i = 0; i < n; i++) t.adapt(f()); };
        run(40, () => .0167); o.fast = P(); run(40, () => .010 + .010 * P()); o.slow = P(); run(300, () => .0167); o.back = P(); run(60, () => .0333); o.capped = P(); return o; });
      yes(r.lite, 'this test needs the light scene'); yes(r.start >= 1.6 && r.fast === r.start, 'start ' + JSON.stringify(r)); yes(r.slow < r.start && r.slow >= 1.3, 'slow ' + JSON.stringify(r)); yes(r.back > r.slow, 'never sharpens again ' + JSON.stringify(r)); yes(r.capped >= r.back * .98, 'a 30-frame battery cap blurs it for nothing ' + JSON.stringify(r)); eq(p.problems, [], 'problems'); await done(p); return `x${r.start}, slow x${r.slow}, back x${r.back}`;
    });
    await check('taos: spinning on sand throws dust and grains, they settle, and the picture stays light', async () => {
      const p = await game(); const r = await p.evaluate(() => { const t = __taos, sc = t.mdl.root.parent, pts = []; sc.traverse((x) => { if (x.isPoints) pts.push(x); }); const live = () => pts.map((x) => x.geometry.attributes.a.array.reduce((n, a, i) => n + (a > 0 && Math.hypot(x.geometry.attributes.position.getX(i) - t.phys.p.x, x.geometry.attributes.position.getZ(i) - t.phys.p.z) < 12), 0)), run = (n) => { for (let i = 0; i < n; i++) t.tick(.033); };
        t.start(150, 90, 1); t.phys.psi = t.phys.psiT = 14; t.phys.drive = '4H'; t.key.u = 1; t.key.l = 1; run(70); const on = live(); t.R.render = window.DRAW; t.tick(.033); const i = { ...t.R.info.render }; t.R.render = () => {}; t.key.u = t.key.l = 0; t.key.h = 1; run(120); t.key.h = 0; return { on, off: live(), calls: i.calls, tri: i.triangles }; });
      eq(r.on.length, 2, 'dust and grains'); yes(r.on[0] > 40 && r.on[1] > 40, 'thrown ' + r.on); yes(r.off.every((n) => n < 30), 'left in the air ' + r.off); yes(r.calls < 150 && r.tri < 300000, `heavy: ${r.calls} calls, ${r.tri} triangles`); eq(p.problems, [], 'problems'); await done(p); return `${r.on} in the air, ${r.calls} calls, ${r.tri} triangles`;
    });
    await check('taos: every car has a curved body, both plates in the open, and stays light', async () => {
      const p = await game(); const r = await p.evaluate(() => { const ray = new THREE.Raycaster(), o = []; for (const k in Car3D.SPECS) for (const lo of [false, true]) {
        const c = Car3D.build(k, null, lo), s = c.spec, g = c.ext.children.find((m) => m.material === c.paint).geometry, N = g.attributes.normal, P = g.attributes.position, door = []; let tri = 0, bad = 0; for (let i = 0; i < N.count; i++) { if (!Number.isFinite(P.getX(i) + N.getX(i))) bad++; }
        c.root.traverse((m) => { if (m.geometry) tri += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; }); c.root.updateMatrixWorld(true); const body = c.ext.children.find((m) => m.material === c.paint); for (let i = 0; i < 30; i++) { ray.set(new THREE.Vector3(3, .64 + (s.belt - .73) * i / 29 - .87, .25), new THREE.Vector3(-1, 0, 0)); const h = ray.intersectObject(body)[0]; if (h && h.point.x > s.W * .4) door.push(h.point.x); }
        const mid = Math.max(...door), tuck = +(mid - door[0]).toFixed(3), shoulder = +(mid - door[door.length - 1]).toFixed(3), seen = [1, -1].map((d) => { const pl = c.ext.children.filter((m) => m.geometry && m.geometry.type === 'PlaneGeometry' && m.geometry.parameters.width === .36)[d > 0 ? 0 : 1], w = pl.getWorldPosition(new THREE.Vector3()); ray.set(w.clone().setZ(w.z + d * 2), new THREE.Vector3(0, 0, -d)); const h = ray.intersectObject(c.ext, true)[0]; return h && h.object === pl; });
        o.push({ k, lo, tuck, shoulder, door: door.length, bad, tri: tri | 0, seen }); Car3D.drop(c.root); } return o; });
      for (const c of r) yes(!c.bad && c.door > 20 && c.tuck > .012 && c.shoulder > .012 && c.seen[0] && c.seen[1] && c.tri < (c.lo ? 42000 : 80000), JSON.stringify(c)); eq(p.problems, [], 'problems'); await done(p); return 'triangles ' + Math.max(...r.filter((c) => !c.lo).map((c) => c.tri)) + ' mine, ' + Math.max(...r.filter((c) => c.lo).map((c) => c.tri)) + ' others';
    });
    await check('taos: the short link opens the game and carries a picture for sharing', async () => {
      const p = await open('taos/?x=1'); await p.waitForURL('**/taos/public/?x=1', { timeout: 5000 }); await p.waitForFunction(() => window.__taos, null, { timeout: 30000 }); for (const f of ['taos/index.html', 'taos/public/index.html']) { const m = read(f).match(/og:image" content="https:\/\/m77mads\.github\.io\/mtm-watch-designer\/([^"]+)"/); yes(m && fs.existsSync(path.join(ROOT, m[1])), f + ' sharing picture'); } eq(p.problems, [], 'problems'); await done(p);
    });
    await check('taos: a first-time player who only presses the gas drives off', async () => {
      const p = await game(); await p.click('#tGo'); await p.waitForFunction(() => __taos.mode === 'drive', null, { polling: 100 }); const r = await p.evaluate(() => { const t = __taos, a = t.phys.p.clone(); t.key.u = 1; for (let i = 0; i < 150; i++) t.tick(.033); return { kmh: t.phys.vf * 3.6, m: a.distanceTo(t.phys.p), sink: t.phys.sink }; }); yes(r.kmh > 40 && r.m > 30 && r.sink < .2, JSON.stringify(r)); await p.screenshot({ path: path.join(OUT, 'taos-first.png') }); eq(p.problems, [], 'problems'); await done(p); return Math.round(r.kmh) + ' km/h after 5 s';
    });
    await check('taos: the first minute teaches four steps, pays once, and never comes back', async () => {
      const p = await game({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }); await p.click('#tGo'); await p.waitForFunction(() => __taos.mode === 'drive', null, { polling: 100 });
      const seen = []; const see = async () => { const v = await p.evaluate(() => { __taos.tick(.033); return [document.getElementById('goN').textContent, [...document.querySelectorAll('.hint')].map((e) => e.id).join()]; }); seen.push(v); return v; };
      eq(await see(), ['1/4', 'gas'], 'first step'); await p.evaluate(() => { __taos.key.u = 1; for (let i = 0; i < 90; i++) __taos.tick(.033); __taos.key.u = 0; }); eq(await see(), ['2/4', 'bAir'], 'second step'); await p.click('#bAir'); eq((await see())[1], 'air', 'points at the pressures'); const over = await p.evaluate(() => { const a = document.getElementById('air').getBoundingClientRect(), g = document.getElementById('goal').getBoundingClientRect(); return a.bottom > g.top + 1; }); yes(!over, 'the hint covers the pressures'); await p.click('#air [data-p="18"]'); eq(await see(), ['3/4', 'b4'], 'third step'); await p.click('#b4'); eq(await see(), ['4/4', ''], 'fourth step');
      const r = await p.evaluate(() => { const t = __taos, c = Life.crest, f = new THREE.Vector3(), m = t.S.money; let s = 0; while (Life.learning && s < 60) { f.set(0, 0, 1).applyQuaternion(t.phys.q); const e = Math.atan2(c[0] - t.phys.p.x, c[1] - t.phys.p.z) - Math.atan2(f.x, f.z), a = Math.atan2(Math.sin(e), Math.cos(e)); t.key.l = a > .05; t.key.r = a < -.05; t.key.u = t.phys.v.length() < 13; t.tick(.033); s += .033; } t.key.l = t.key.r = t.key.u = 0; return { s, pay: t.S.money - m, offer: document.getElementById('goT').textContent, go: !document.getElementById('goG').hidden }; });
      yes(r.s < 40, 'did not reach the dune: ' + r.s); eq([r.pay, r.go], [3000, true], 'prize and offer'); await p.evaluate(() => { document.getElementById('goX').click(); Life.teach(); document.getElementById('goX').click(); }); eq(await p.evaluate(() => __taos.S.money), 28000, 'skipping must not pay'); await p.reload(); await p.waitForFunction(() => window.__taos && !document.getElementById('load')); await p.click('#tGo'); await p.waitForFunction(() => __taos.mode === 'drive', null, { polling: 100 }); eq(await p.evaluate(() => [Life.learning, document.getElementById('goal').hidden]), [null, true], 'came back'); eq(p.problems, [], 'problems'); await done(p); return 'dune reached in ' + Math.round(r.s) + ' s';
    });
    await check('taos: daily challenge is one fair track a day, pays each star once, and counts days', async () => {
      const p = await game(); const r = await p.evaluate(() => {
        const o = {}, d0 = Life.today(), now = Date.now; o.same = JSON.stringify(Life.make(d0).path) === JSON.stringify(Life.make(d0).path); const all = []; for (let d = d0; d < d0 + 120; d++) all.push(Life.make(d)); o.uniq = new Set(all.map((m) => m.path.join())).size; o.len = [Math.min(...all.map((m) => m.len)), Math.max(...all.map((m) => m.len))]; o.bad = all.filter((m) => m.path.length !== 9 || m.path.some((q) => Math.abs(q[0]) > 950 || Math.abs(q[1]) > 950 || World.solids(...q).some((e) => !e[3] && Math.hypot(e[0] - q[0], e[1] - q[1]) < e[2] + 2))).length;
        const t = __taos, run = (sec) => { Life.daily(); Play.begin('daily', false); while (Play.race.go > 0) t.tick(.05); Play.race.el = sec; for (let k = 0; k < 40 && !Play.race.done; k++) { const q = Play.race.tr.path[Play.race.i]; t.phys.place(q[0], q[1], 0); t.tick(.016); if (World.solids(...q).some((e) => Math.hypot(e[0] - q[0], e[1] - q[1]) < e[2] + 2)) o.tree = q; } const v = { pay: t.S.money, ...t.S.dy, title: document.getElementById('resT').textContent, share: !document.getElementById('resS').hidden }; Play.close(); return v; }, T3 = Life.daily().T3, m0 = t.S.money;
        const a = run(T3[2] - 4), b = run(T3[2] - 5), c = run(T3[0] - 4); Date.now = () => now() + 864e5; const e = run(200); Date.now = () => now() + 4 * 864e5; const f = run(200); Date.now = now; o.pay = [a.pay - m0, b.pay - a.pay, c.pay - b.pay, e.pay - c.pay, f.pay - e.pay]; o.st = [a.st, b.st, c.st, e.st]; o.n = [a.n, c.n, e.n, f.n]; o.title = c.title; o.share = c.share; o.time = World.time === t.S.time; o.rt = t.S.rt.daily; t.menu('race'); o.menu = document.querySelectorAll('#menu [data-life=daily]').length; return o; });
      yes(r.same && r.uniq === 120 && r.bad === 0 && !r.tree && r.len[0] > 500 && r.len[1] < 1100, 'tracks: ' + JSON.stringify(r)); eq(r.pay, [7000, 0, 6000, 5000, 4000], 'points'); eq(r.st, [1, 1, 3, 0], 'stars'); eq(r.n, [1, 1, 2, 1], 'days in a row'); yes(r.share && /★★★/.test(r.title) && r.time && r.menu === 1 && r.rt === undefined, 'result: ' + JSON.stringify(r)); await p.click('#menu [data-life=daily]'); await p.waitForFunction(() => typeof Play !== 'undefined' && Play.race && Play.race.t === 'daily', null, { polling: 100 });   /* today's map may reload the page first */ eq(p.problems, [], 'problems'); await done(p); return '120 days, ' + Math.round(r.len[0]) + '-' + Math.round(r.len[1]) + ' m';
    });
    await check('taos: camps welcome and repair, camels step aside and are solid, and the scene stays light', async () => {
      const p = await game(); const r = await p.evaluate(() => {
        const t = __taos, o = {}, c = Life.CAMPS[0], y = c.G.rotation.y, run = (n, f) => { for (let i = 0; i < n; i++) { t.tick(.033); if (f) f(); } }, at = () => t.start(c.x + Math.sin(y) * 11, c.z + Math.cos(y) * 11, y + Math.PI); o.near = Life.CAMPS.some((a) => Math.abs(a.x - World.roadX(a.z)) < 25);
        at(); Car3D.dent(t.mdl, t.phys.p.clone(), new THREE.Vector3(0, 0, 1), 1); o.dent = t.mdl.dents; const m = t.S.money; run(70); o.pay = t.S.money - m; o.fixed = t.mdl.dents || 0; t.start(c.x + 60, c.z, 0); run(5); at(); run(70); o.again = t.S.money - m; t.R.render = window.DRAW; t.tick(.033); o.draw = { ...t.R.info.render }; t.R.render = () => {};
        const k = Life.camels[0], g = [k.x, k.z]; t.start(k.x + 7, k.z - 9, Math.atan2(-7, 9)); t.phys.drive = '4H'; t.phys.psi = t.phys.psiT = 14; t.key.u = 1; let min = 99; run(90, () => { for (const q of Life.camels) min = Math.min(min, Math.hypot(q.x - t.phys.p.x, q.z - t.phys.p.z)); }); t.key.u = 0; o.min = min; o.ran = Math.hypot(k.x - g[0], k.z - g[1]); o.solid = World.solids(k.x, k.z).length > 0; o.herd = Life.camels.every((q) => Math.abs(q.x - World.roadX(q.z)) > 20); return o; });
      yes(!r.near && r.dent > 0 && r.fixed === 0, 'camp: ' + JSON.stringify(r)); eq([r.pay, r.again], [1500, 1500], 'hospitality once a day'); yes(r.ran > 4 && r.min > 1.2 && r.solid && r.herd, 'camels: ' + JSON.stringify(r)); yes(r.draw.calls < 190 && r.draw.triangles < 420000, 'heavy: ' + JSON.stringify(r.draw)); eq(p.problems, [], 'problems'); await done(p); return r.draw.calls + ' draw calls at a camp, camels keep ' + r.min.toFixed(1) + ' m';
    });
    await check('taos: quick to turn and to speed up, and letting air out frees a stuck car', async () => {
      const p = await game(); const r = await p.evaluate(() => { const F = World.surf, H = World.height, N = World.normal, mk = (d, a) => { const s = Car3D.SPECS.fatk, P = new Car3D.Phys(s, { hp: s.hp, grip: 1, spring: 1 }); P.on = P.auto = true; P.gear = 1; P.drive = d; P.psi = P.psiT = a; return P; }, I = { gas: 1, brake: 0, hand: 0, steer: 0 }, d = new THREE.Vector3(), yaw = (P) => { d.set(0, 0, 1).applyQuaternion(P.q); return Math.atan2(d.x, d.z) * 57.3; };
        World.height = () => 0; World.normal = (x, z, v) => v.set(0, 1, 0); World.surf = () => 1; const A = mk('2H', 35); A.place(0, 0, 0); let t80 = 0; while ((A.vf || 0) < 22.2 && t80 < 20) { A.step(1 / 120, I); t80 += 1 / 120; } const B = mk('2H', 35); B.place(0, 0, 0); while ((B.vf || 0) < 16.7) B.step(1 / 120, I); I.gas = .4; I.steer = 1; for (let i = 0; i < 120; i++) B.step(1 / 120, I); const turn = yaw(B); World.surf = () => 0; const C = mk('4H', 18); C.place(0, 0, 0); I.gas = 1; I.steer = 0; while ((C.vf || 0) < 8.3) C.step(1 / 120, I); I.gas = .4; I.steer = 1; for (let i = 0; i < 120; i++) C.step(1 / 120, I); const sand = yaw(C); World.surf = F; World.height = H; World.normal = N;
        let stuck = 0, free = 0; for (let s = 0; s < 12; s++) { const P = mk('2H', 35); I.gas = 1; I.steer = 0; P.place(150 + (s % 4) * 31, 90 + (s >> 2) * 29, s); for (let i = 0; i < 1440; i++) P.step(1 / 120, I); if (P.sink < .5) continue; stuck++; P.psiT = 12; P.drive = '4H'; P.gear = 1; I.gas = 0; while (P.psi > 12.1) P.step(1 / 120, I); const a = P.p.clone(); I.gas = .5; for (let i = 0; i < 1200; i++) P.step(1 / 120, I); if (P.sink < .1 && a.distanceTo(P.p) > 2) free++; } return { t80, turn, sand, stuck, free }; });
      yes(r.t80 < 5.8 && Math.abs(r.turn) > 25 && Math.abs(r.sand) > 45, 'feel: ' + JSON.stringify(r)); yes(r.stuck > 8 && r.free === r.stuck, 'freed ' + r.free + ' of ' + r.stuck); eq(p.problems, [], 'problems'); await done(p); return '0-80 in ' + r.t80.toFixed(1) + 's, freed ' + r.free + ' of ' + r.stuck;
    });
    await check('taos: a hard crash throws and dents cars, trees stop or fall, and the workshop repairs', async () => {
      const p = await game(); const r = await p.evaluate(() => { const t = __taos, c = Traffic.cars[0], run = (n, f) => { for (let i = 0; i < n; i++) { t.tick(.033); if (f) f(); } }, o = {}; c.b = null; c.dir = 1; t.start(World.roadX(20) - 1.9, 20, 0); run(5); c.z = 34; c.s = 0; c.halt = 9; c.ox = 0; run(1); t.phys.p.x = c.p.x + .4; t.phys.v.set(0, 0, 24); const sum = (m) => { let q = 0; for (const e of (m.ext || m.body).children) if (e.geometry) for (const v of e.geometry.attributes.position.array) q += Math.abs(v); return q; }, s0 = [sum(c.m), sum(t.mdl)]; let air = 0; run(70, () => { air = Math.max(air, c.p.y - World.height(c.p.x, c.p.z) - Car3D.CG); }); o.air = air; o.slid = c.p.z - 34; o.dents = [sum(c.m), sum(t.mdl)].map((q, i) => Math.abs(q - s0[i]));
        t.start(300, -200, 0); let T = null; for (let x = 200; x < 600 && !T; x += 4) for (let z = -450; z < -50 && !T; z += 4) { const q = World.solids(x, z).find((e) => e[3]); if (q) T = q.slice(); } o.tree = []; { let n = 0; const cs = Snd.crash; Snd.crash = () => n++; t.phys.place(T[0], T[1] - 3, 0); t.key.u = 1; run(90); t.key.u = 0; Snd.crash = cs; o.lean = n; } for (const v of [9, 28]) { t.phys.place(T[0], T[1] - 3.6, 0); t.phys.v.set(0, 0, v); let past = -9; run(25, () => { past = Math.max(past, t.phys.p.z - T[1]); }); o.tree.push(past > 0); } o.fell = !World.solids(T[0], T[1]).some((e) => e[3]); t.garage(); o.after = t.mdl.dents || 0; return o; });
      yes(r.lean < 8, 'crash sound repeats while leaning on a tree: ' + r.lean); yes(r.air > .4 && r.slid > 8 && r.dents[0] > 0 && r.dents[1] > 0, 'crash: ' + JSON.stringify(r)); eq(r.tree, [false, true], 'passing the tree slow and fast'); yes(r.fell, 'tree still stands'); eq(r.after, 0, 'dents after the workshop'); eq(p.problems, [], 'problems'); await done(p); return 'thrown ' + r.air.toFixed(1) + ' m up, ' + r.slid.toFixed(0) + ' m on';
    });
    await check('taos: the speed camera pays above the limit only, once, with a picture', async () => {
      const p = await game(); const r = await p.evaluate(() => { const t = __taos; t.R.render = window.DRAW; const go = (z, v) => { t.start(World.roadX(z - 12) - 1.9, z - 12, 0); t.phys.v.set(0, 0, v); for (const w of t.phys.wh) w.om = v / .42; const m = t.S.money; for (let i = 0; i < 16; i++) t.tick(.033); if (!document.getElementById('tk').hidden) window.CARD = 1; return [t.S.money - m, t.phys.p.z > z]; }; Traffic.n = 0; const z = World.camNear(0); return [go(z + 1400, 24), go(z, 42), go(z, 42)]; }); eq(r[0], [0, true], 'under the limit'); yes(r[1][0] > 1000 && r[1][1], 'ticket: ' + r[1]); eq(r[2], [0, true], 'straight back through'); yes(await p.evaluate(() => window.CARD), 'no ticket card');
      yes(await p.evaluate(() => { const d = document.getElementById('tkc').getContext('2d').getImageData(0, 0, 320, 150).data, s = new Set(); for (let i = 0; i < d.length; i += 404) s.add(d[i] >> 3 << 10 | d[i + 1] >> 3 << 5 | d[i + 2] >> 3); return s.size > 20; }), 'picture is blank'); eq(p.problems, [], 'problems'); await done(p); return '+' + r[1][0];
    });
    await check('taos: the speed camera card keeps the road clear', async () => {
      const out = []; for (const [w, h, touch] of [[932, 320, 1], [844, 390, 1], [667, 330, 1], [390, 700, 1], [1280, 720, 0]]) {
        const p = await game({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch }); await p.evaluate(() => { const t = __taos; t.R.render = window.DRAW; Traffic.n = 0; const z = World.camNear(0); t.start(World.roadX(z - 12) - 1.9, z - 12, 0); t.phys.v.set(0, 0, 52); for (const q of t.phys.wh) q.om = 52 / .42; for (let i = 0; i < 12; i++) t.tick(.033); });
        await p.waitForTimeout(400); if (w === 932) await p.screenshot({ path: path.join(OUT, 'taos-camera.png') }); const r = await p.evaluate(() => { const b = id => { const q = document.getElementById(id).getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; }, hit = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1, k = b('tk'), rot = innerHeight > innerWidth; return { shown: !document.getElementById('tk').hidden, hit: ['spd', 'pad', 'bar', 'gas', 'brk', 'hb'].filter(i => hit(k, b(i))), edge: rot ? k[3] / innerHeight : k[2] / innerWidth, size: [k[2] - k[0], k[3] - k[1]].map(Math.round) }; });
        yes(r.shown, 'no card at ' + w); eq(r.hit, [], `card covers a control at ${w}x${h}`); yes(r.edge < .36, `card reaches the road at ${w}x${h}: ${r.edge}`); eq(p.problems, [], 'problems'); out.push(r.size.join('x')); await done(p); } return out.join(' '); });
    await check('taos: quick double taps never zoom the page, and a zoomed page keeps its layout', async () => {
      const p = await game({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true }); await p.evaluate(() => { __taos.start(150, 90, 1); window.ENDS = []; for (const k of ['touchstart', 'touchend']) addEventListener(k, (e) => { ENDS.push(k + ':' + e.defaultPrevented); }); });
      const c = await p.context().newCDPSession(p), tap = async (id, n) => { const b = await p.locator(id).boundingBox(), q = { x: b.x + b.width / 2, y: b.y + b.height / 2 }; await p.evaluate(() => { ENDS.length = 0; }); for (let i = 0; i < n; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [q] }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } return p.evaluate(() => ENDS.join()); };
      for (const id of ['#gas', '#brk', '#hb', '#pad']) { const r = await tap(id, 2); eq((r.match(/touchstart:true/g) || []).length, 2, id + ' lets the browser have the tap: ' + r); }
      await p.waitForTimeout(600); await p.tap('#bMin'); await p.waitForTimeout(600); const led = () => p.evaluate(() => document.getElementById('bLed').classList.contains('on')), l0 = await led(), r = await tap('#bLed', 2); yes(r.endsWith('touchend:true'), 'second tap on a button: ' + r); await p.waitForTimeout(450); eq(await led(), l0, 'two taps did not count as two'); await p.waitForTimeout(600); await tap('#bLed', 1); await p.waitForTimeout(450); eq(await led(), !l0, 'one tap');
      const z = await p.evaluate(() => { const st = document.getElementById('stage'), get = () => [st.style.width, st.style.height, st.style.transform].join(), a = get(), w = innerWidth, h = innerHeight; let k = 1; Object.defineProperty(visualViewport, 'scale', { get: () => k, configurable: true }); Object.defineProperty(window, 'innerWidth', { get: () => w / k, configurable: true }); Object.defineProperty(window, 'innerHeight', { get: () => h / k, configurable: true }); const out = [a]; for (k of [2.2, 1.3, 1]) { dispatchEvent(new Event('resize')); visualViewport.dispatchEvent(new Event('resize')); out.push(get()); } return out; }); eq(z, [z[0], z[0], z[0], z[0]], 'layout under zoom'); eq(p.problems, [], 'problems'); await done(p);
    });
    await check('taos: on a phone the controls leave the view open, the wheel is round, and hidden photo buttons return on a tap', async () => {
      const p = await game({ viewport: { width: 874, height: 330 }, hasTouch: true, isMobile: true }); const r = await p.evaluate(() => { document.getElementById('safe').style.padding = '0 62px 21px 62px'; dispatchEvent(new Event('resize')); const t = __taos; t.start(150, 90, 1); for (let i = 0; i < 20; i++) t.tick(.033); const B = [...document.querySelectorAll('#hud>*')].filter((e) => e.offsetWidth && getComputedStyle(e).pointerEvents !== 'none').map((e) => [e.id, e.getBoundingClientRect()]); const hit = []; for (const [i, a] of B) { for (const [j, b] of B) if (i < j && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) hit.push(i + '/' + j); if (a.left < 62 || a.right > 812 || a.bottom > 330) hit.push(i + ' under the notch'); } return { area: B.reduce((q, [, b]) => q + b.width * b.height, 0) / (874 * 330), hit, stage: document.getElementById('stage').offsetWidth, small: [...document.querySelectorAll('#hud button')].filter((e) => e.offsetWidth && Math.min(e.offsetWidth, e.offsetHeight) < 40).map((e) => e.id) }; });
      yes(r.area < .16, 'controls cover ' + r.area.toFixed(2)); eq(r.hit, [], 'overlap'); eq(r.small, [], 'buttons too small to press'); eq(r.stage, 874, 'width used'); yes(await p.isVisible('#b4') && await p.isVisible('#bAir') && !await p.isVisible('#bLed'), 'short bar');
      const c = await p.context().newCDPSession(p), b = await p.locator('#pad').boundingBox(), touch = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }), steer = () => p.evaluate(() => { for (let i = 0; i < 30; i++) __taos.tick(.033); return __taos.phys.steer; }), X = b.x + b.width / 2, Y = b.y + b.height / 2; await touch('touchStart', X, Y); await touch('touchMove', X + 45, Y - 20); const right = await steer(); await touch('touchMove', X - 120, Y + 30); const left = await steer(); await touch('touchEnd'); const mid = await steer(); yes(right < -.2 && left > .2 && Math.abs(mid) < .02, 'steer ' + [right, left, mid]);
      await p.tap('#bMin'); yes(await p.isVisible('#bLed'), 'full bar'); await p.evaluate(() => { for (let i = 0; i < 260; i++) __taos.tick(.033); }); yes(!await p.isVisible('#bLed'), 'full bar stays open'); await p.tap('#bMin'); await p.tap('#bPh'); await p.tap('#phb [data-h]'); await p.waitForTimeout(5600); yes(!await p.isVisible('#phb'), 'buttons came back alone'); await p.touchscreen.tap(437, 150); await p.waitForTimeout(400); yes(await p.isVisible('#phb'), 'a tap did not bring the buttons back'); await p.tap('#phb [data-x]'); eq(await p.evaluate(() => __taos.mode), 'drive', 'back to driving'); eq(p.problems, [], 'problems'); await done(p); return 'controls cover ' + Math.round(r.area * 100) + '%';
    });
    await check('taos: on an upright phone the picture turns and the wheel still follows the finger', async () => {
      const p = await game({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true }); await p.evaluate(() => __taos.start(150, 90, 1)); const s = await p.locator('#pad').boundingBox(); const top = await p.locator('#bar').boundingBox(); yes(top.height > top.width * 2, 'the top bar did not turn');
      const c = await p.context().newCDPSession(p); await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: s.x + s.width / 2, y: s.y + s.height * .9 }] }); await p.evaluate(() => { for (let i = 0; i < 30; i++) __taos.tick(.033); }); const a = await p.evaluate(() => __taos.phys.steer); yes(a < -.2, 'right steer gave ' + a); eq(p.problems, [], 'problems'); await done(p);
    });
    // الخرايط
    const on = async (k, o) => { const p = await open('taos/public/index.html?m=' + k, { viewport: { width: 844, height: 390 }, ...o }); await p.waitForFunction(() => window.__taos && !document.getElementById('load'), null, { timeout: 60000, polling: 200 }); await p.evaluate(() => { window.DRAW = __taos.R.render; __taos.R.render = () => {}; }); return p; };
    const feel = () => { const t = __taos, H = World.height, N = World.normal, F = World.surf, o = { k: World.k }; let a = 0, n = 0; for (let x = -600; x < 600; x += 23) for (let z = -600; z < 600; z += 23) { a += Math.abs(World.bed(x, z) - World.bed(x + 5, z)); n++; } o.rough = a / n;
      // 6 ثواني دعسة كاملة، وبعدها بريك من نفس السرعة
      const run = (sf) => { const c = Car3D.SPECS.fatk, P = new Car3D.Phys(c, { hp: c.hp, grip: 1, spring: 1 }), I = { gas: 1, brake: 0, hand: 0, steer: 0 }; World.surf = () => sf; World.height = () => 50; World.normal = (x, z, v) => v.set(0, 1, 0); P.on = P.auto = true; P.gear = 1; P.drive = '4H'; P.psi = P.psiT = 16; P.place(150, 90, 0); for (let i = 0; i < 720; i++) P.step(1 / 120, I); const top = P.vf * 3.6; for (let i = 0; i < 3000 && P.vf < 9; i++) P.step(1 / 120, I); const v = P.vf, z = P.p.z; I.gas = 0; I.brake = 1; for (let i = 0; i < 2400 && P.vf > .5; i++) P.step(1 / 120, I); return [top, (P.p.z - z) * 81 / v / v]; }; o.soil = run(0); o.ice = run(3); o.mud = run(4); World.height = H; World.normal = N; World.surf = F; return o; };
    await check('taos: every map has its own ground and its own grip, and the desert is as it was', async () => {
      const r = {}; for (const k of ['desert', 'snow', 'forest', 'swamp', 'safari']) { const p = await on(k); r[k] = await p.evaluate(feel); eq(r[k].k, k, 'map'); if (k === 'desert') eq(await p.evaluate(() => { let h = 0, s = 0; for (let i = 0; i < 6000; i++) { const x = (i % 77 - 38) * 27.3, z = ((i / 77 | 0) - 39) * 26.1; h += World.height(x, z) * (1 + i % 7); s += World.surf(x, z) * (i % 5); } return [Math.round(h), s]; }), [372644, 1339], 'the desert ground changed'); eq(p.problems, [], k + ' problems'); await done(p); }
      const d = r.desert.soil, s = r.snow, m = JSON.stringify(r); yes(s.soil[1] > d[1] * 1.2, 'snow does not slide ' + m); yes(s.ice[1] > s.soil[1] * 2, 'ice is not ice ' + m); yes(r.swamp.mud[0] < d[0] * .8, 'deep mud is not heavy ' + m); yes(r.safari.soil[0] > r.swamp.soil[0], 'hard ground is not faster ' + m); yes(r.swamp.rough < r.forest.rough * .7, 'the swamp is not flat ' + m); yes(d[1] > 2 && d[1] < 20, 'sand braking ' + m); return 'braking from 32 km/h: sand ' + d[1].toFixed(0) + ' m, snow ' + s.soil[1].toFixed(0) + ' m, ice ' + s.ice[1].toFixed(0) + ' m';
    });
    await check('taos: each map draws its plants, animals and camp, and stays about as light as the desert', async () => {
      const out = []; for (const k of ['snow', 'forest', 'swamp', 'safari']) { const p = await on(k), r = await p.evaluate(() => { const t = __taos; t.R.render = window.DRAW; const see = (x, z, y) => { t.R.render = () => {}; t.start(x, z, y); for (let i = 0; i < 4; i++) t.tick(.033); t.R.render = window.DRAW; t.tick(.033); return [t.R.info.render.calls, t.R.info.render.triangles]; }; const c = Life.CAMPS[0], y = c.G.rotation.y; return { plain: see(70, 40, 1), camp: see(c.x + Math.sin(y) * 18, c.z + Math.cos(y) * 18, y + Math.PI), dry: Life.CAMPS.every((c) => World.bed(c.x, c.z) > World.W), crest: World.bed(...Life.crest) > World.W, kinds: new Set(World.M.herd.map((h) => h[0])).size, tracks: ['sand', 'dunes', 'climb'].every((q) => Play.TRACKS[q].path.every((a) => a.every(Number.isFinite))) }; });
        yes(r.dry && r.crest && r.tracks, k + ' has a camp or a goal under water ' + JSON.stringify(r)); for (const q of ['plain', 'camp']) yes(r[q][0] < 190 && r[q][1] < 440000, k + ' is heavy ' + JSON.stringify(r)); out.push(k + ' ' + r.plain); await p.screenshot({ path: path.join(OUT, 'taos-' + k + '.png') }); eq(p.problems, [], k + ' problems'); await done(p); } return out.join(', ');
    });
    await check('taos: a player picks a map, keeps points, and each map has its own records', async () => {
      const p = await game({ viewport: { width: 667, height: 330 }, hasTouch: true, isMobile: true }); const box = await p.locator('#title h1').boundingBox(); yes(box.y >= 0, 'the title is cut'); await p.evaluate(() => { __taos.S.money = 4321; __taos.S.done[0] = 1; __taos.S.best[0] = 9; }); await p.tap('#tMap'); eq(await p.locator('[data-map]').count(), 5, 'maps'); await p.screenshot({ path: path.join(OUT, 'taos-maps.png') }); await Promise.all([p.waitForNavigation(), p.tap('[data-map=snow]')]);
      await p.waitForFunction(() => window.__taos && __taos.mode === 'drive' && !document.getElementById('load'), null, { timeout: 60000, polling: 200 }); eq(await p.evaluate(() => [World.k, __taos.S.map, __taos.S.money]), ['snow', 'snow', 4321], 'after the change'); await p.evaluate(() => __taos.menu('play')); const t = await p.locator('#menu [data-p="0"]').innerText(); yes(!/✓|9\.0/.test(t), 'a desert record shows on snow: ' + t); await p.reload(); await p.waitForFunction(() => window.__taos && !document.getElementById('load'), null, { timeout: 60000, polling: 200 }); eq(await p.evaluate(() => [World.k, __taos.mode]), ['snow', 'title'], 'next visit'); eq(p.problems, [], 'problems'); await done(p);
    });
    await check('taos: a slow first frame does not freeze the car', async () => {
      const p = await open('taos/public/terms.html'); await p.addInitScript(() => { const r = window.requestAnimationFrame.bind(window); let first = 1; window.requestAnimationFrame = f => r(t => { if (f.name === 'frame' && first) { first = 0; window.LATE = 1; f(t - 3000); } else f(t); }); }); await p.goto(new URL('/taos/public/index.html', BASE).href); await p.waitForFunction(() => window.LATE, null, { timeout: 60000, polling: 100 });
      const v = await p.evaluate(() => { __taos.R.render = () => {}; __taos.start(World.roadX(20) - 1.9, 20, 0); __taos.key.u = 1; for (let i = 0; i < 40; i++) __taos.tick(.033); return __taos.phys.v.length(); }); yes(v > 2, 'the gas is dead after a slow load: ' + v); await done(p); return v.toFixed(1) + ' m/s'; });
    await check('taos: a gamepad drives, walks every menu, and hands back to touch', async () => {
      const p = await game({ viewport: { width: 1280, height: 720 } }); await p.evaluate(() => { window.GP = { id: 'pad', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.GP]; dispatchEvent(new Event('gamepadconnected')); window.tk = n => { for (let i = 0; i < n; i++) __taos.tick(.033); }; window.press = (i, n = 3) => { GP.buttons[i] = { pressed: true, value: 1 }; tk(n); GP.buttons[i] = { pressed: false, value: 0 }; tk(2); }; window.cur = () => { const e = document.querySelector('.pf'); return e && (e.id || e.dataset.tab || e.dataset.map || e.textContent); }; tk(5); });
      eq(await p.evaluate(() => Pad.st.on), false, 'an idle pad took over'); const nav = await p.evaluate(() => { press(13); const a = cur(); const seen = new Set(); for (const d of [12, 12, 12, 15, 14, 13, 13, 13, 13]) { press(d); seen.add(cur()); } return [a, [...seen]]; }); eq(nav[0], 'tGo', 'first button'); for (const k of ['tDay', 'tMap']) yes(nav[1].includes(k), 'cannot reach ' + k + ' ' + nav[1]); yes(/RT/.test(await p.textContent('#keys')), 'no help');
      const r = await p.evaluate(() => { const o = {}, t = __taos; t.start(World.roadX(20) - 1.9, 20, 0); tk(3); GP.buttons[7] = { pressed: true, value: .35 }; tk(50); o.half = t.phys.v.length(); t.start(World.roadX(20) - 1.9, 20, 0); GP.buttons[7] = { pressed: true, value: 1 }; tk(50); o.full = t.phys.v.length(); const y = () => { const f = new THREE.Vector3(0, 0, 1).applyQuaternion(t.phys.q); return Math.atan2(f.x, f.z); }; const y0 = y(); GP.axes[0] = .8; tk(25); o.right = y() - y0; GP.axes[0] = 0; GP.buttons[7] = { pressed: false, value: 0 }; GP.buttons[6] = { pressed: true, value: 1 }; const v = t.phys.v.length(); tk(20); o.brake = [v, t.phys.v.length()]; GP.buttons[6] = { pressed: false, value: 0 };
        o.touchHidden = !document.getElementById('gas').getClientRects().length; const d = t.phys.drive; press(12); o.x4 = d !== t.phys.drive; const a = t.phys.psiT; press(13); o.air = a !== t.phys.psiT; const w = t.view; press(3); o.cam = true;
        press(9); o.menu = !document.getElementById('menu').hidden; const sp = t.phys.v.length(); o.tabs = []; for (let i = 0; i < 6; i++) { press(5); o.tabs.push(document.querySelector('#menu [data-tab].on').dataset.tab); } press(5); press(5); press(5); o.snd0 = JSON.stringify(t.S.au || {}); const inS = () => document.querySelector('.pf').closest('.stp'); for (const d of [13, 14, 13, 13, 13]) if (!inS()) press(d); const q = document.querySelector('.pf'); o.inStp = !!q.closest('.stp'); if (q.disabled || q.getAttribute('aria-label').startsWith('زيد')) press(14); const lab = document.querySelector('.pf').getAttribute('aria-label'); press(0); o.stay = [lab, document.querySelector('.pf').getAttribute('aria-label')]; o.snd1 = JSON.stringify(t.S.au || {});
        const all = b => { const L = Pad.list(b), s = new Set([L[0]]), Q = [L[0]]; while (Q.length) { const e = Q.pop(); for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = Pad.next(b, e, ...d); if (n && !s.has(n)) { s.add(n); Q.push(n); } } } return L.filter(e => !s.has(e)).map(e => e.textContent); }; o.lost = []; for (let i = 0; i < 6; i++) { press(5); o.lost.push(...all(document.getElementById('menu'))); }
        press(1); o.closed = document.getElementById('menu').hidden; o.hand = Pad.st.hand; return o; });
      yes(r.half > .5 && r.full > r.half * 1.3, 'the gas is not analog ' + r.half + ' ' + r.full); yes(r.right < -.1, 'steering ' + r.right); yes(r.brake[1] < r.brake[0] * .7, 'brake ' + r.brake); yes(r.touchHidden && r.x4 && r.air, 'buttons ' + JSON.stringify(r)); yes(r.menu && r.closed && !r.hand, 'menu'); eq(r.lost, [], 'menu buttons the pad cannot reach'); eq([...new Set(r.tabs)].length, 6, 'tabs ' + r.tabs); yes(r.inStp && r.snd0 !== r.snd1, 'sound steps ' + JSON.stringify(r)); eq(r.stay[0], r.stay[1], 'loses its place after a press');
      await p.evaluate(() => { __taos.menu('play'); tk(2); document.querySelector('#menu [data-a=g]').click(); }); await p.waitForFunction(() => __taos.mode === 'garage', null, { polling: 50 }); eq(await p.evaluate(() => { tk(3); const T = []; for (let i = 0; i < 4; i++) { press(5); T.push(document.querySelector('#tabs .on').textContent); } for (let i = 0; i < 6; i++) press(13); return [new Set(T).size > 2, !!document.querySelector('#gar .pf')]; }), [true, true], 'workshop'); await p.evaluate(() => { __taos.R.render = window.DRAW; __taos.tick(.016); }); await p.screenshot({ path: path.join(OUT, 'taos-pad.png') }); await p.evaluate(() => { __taos.R.render = () => {}; press(1); }); await p.waitForFunction(() => __taos.mode === 'drive', null, { polling: 50 });
      eq(await p.evaluate(() => { tk(3); GP.connected = false; tk(3); return [Pad.st.on, !document.getElementById('menu').hidden]; }), [false, true], 'unplugging does not pause'); await p.evaluate(() => { GP.connected = true; dispatchEvent(new Event('gamepadconnected')); press(1); }); await p.mouse.click(5, 5); eq(await p.evaluate(() => [Pad.st.on, document.querySelectorAll('.pf').length]), [false, 0], 'touch does not take over'); eq(p.problems, [], 'problems'); await done(p); return `half ${r.half.toFixed(1)} full ${r.full.toFixed(1)} m/s`; });
    await check('taos: real places stay hidden until the private link, then show with their credit', async () => {
      const ctx = { viewport: { width: 844, height: 390 } }, p = await game(ctx); const all = () => p.evaluate(() => [...document.querySelectorAll('[data-map]')].map(b => b.dataset.map));
      await p.evaluate(() => document.getElementById('tMap').click()); eq(await all(), ['desert', 'snow', 'forest', 'swamp', 'safari'], 'public maps'); eq(await p.evaluate(() => typeof GEO), 'undefined', 'terrain data loaded for a public map'); yes(!/Copernicus/.test(await p.textContent('#menu')), 'credit without maps');
      for (let d = 0; d < 16; d++) yes(await p.evaluate(d => !MAPS.all[MAPS.open[d % MAPS.open.length]].trial, d), 'a trial map in the daily');
      const u = new URL(p.url()); u.search = '?m=trial'; await p.goto(u.href); await p.waitForFunction(() => window.__taos && !document.getElementById('load'), null, { timeout: 60000, polling: 200 }); eq(await p.evaluate(() => World.k), 'desert', 'map'); await p.evaluate(() => document.getElementById('tMap').click()); eq((await all()).slice(5), ['salmi', 'nafud', 'liwa'], 'trial maps'); yes(/Copernicus DEM/.test(await p.textContent('#menu')) && /Airbus/.test(await p.textContent('#menu')), 'no credit'); await p.evaluate(() => document.querySelector('[data-map=liwa]').scrollIntoView()); await p.screenshot({ path: path.join(OUT, 'taos-trial.png') });
      u.search = ''; await p.goto(u.href); await p.waitForFunction(() => window.__taos && !document.getElementById('load'), null, { timeout: 60000, polling: 200 }); await p.evaluate(() => document.getElementById('tMap').click()); eq((await all()).length, 8, 'forgets the unlock'); eq(p.problems, [], 'problems'); await done(p); });
    await check('taos: real places keep the shape of the land, drive well and stay light', async () => {
      const r = {}; await Promise.all(['salmi', 'nafud', 'liwa'].map(async k => { const p = await on(k); r[k] = await p.evaluate(() => {
        const o = { k: World.k }, P = World.PEAKS, top = P.reduce((a, b) => b.H > a.H ? b : a); o.top = [top.name, Math.round(World.height(top.x, top.z))]; let lo = 1e9, hi = -1e9, road = 0; for (let x = -2500; x <= 2500; x += 50) for (let z = -2500; z <= 2500; z += 50) { const h = World.height(x, z); if (!isFinite(h)) throw Error('hole in the ground'); lo = Math.min(lo, h); hi = Math.max(hi, h); } for (let z = -2500; z < 2500; z += 10) road = Math.max(road, Math.abs(World.height(World.roadX(z + 10), z + 10) - World.height(World.roadX(z), z)) / 10); o.lo = Math.round(lo); o.hi = Math.round(hi); o.road = +road.toFixed(2);
        const sf = new Set(); for (let i = 0; i < 4000; i++) sf.add(World.surf((i % 63 - 31) * 40, ((i / 63 | 0) - 31) * 40)); o.hard = sf.has(5); o.rocks = sf.has(2); o.far = Object.values(Play.TRACKS).map(t => t.path.length); __taos.start(70, 40, 1); for (let i = 0; i < 40; i++) __taos.tick(.033); __taos.R.render = window.DRAW; __taos.tick(.033); o.calls = __taos.R.info.render.calls; o.tri = __taos.R.info.render.triangles; return o; }); eq(p.problems, [], k + ' problems'); await done(p); }));
      eq(Object.keys(r).map(k => r[k].k).sort(), ['liwa', 'nafud', 'salmi'], 'maps'); eq(r.liwa.top[0], 'تل مرعب', 'highest dune'); yes(r.liwa.top[1] > 110 && r.liwa.top[1] < 135, 'Moreeb height ' + r.liwa.top); yes(r.liwa.hi - r.liwa.lo > r.nafud.hi - r.nafud.lo && r.nafud.hi - r.nafud.lo > r.salmi.hi - r.salmi.lo - 20, 'relief ' + JSON.stringify(r)); for (const k in r) { yes(r[k].road < .2, k + ' road is steep'); yes(r[k].hard && !r[k].rocks, k + ' ground'); yes(Math.min(...r[k].far) >= 3, k + ' races'); yes(r[k].calls < 190 && r[k].tri < 440e3, k + ' is heavy ' + r[k].calls + '/' + r[k].tri); } return JSON.stringify(r); });
  },
};

(async () => {
  const unknown = ONLY.filter((n) => !suites[n]); if (unknown.length) throw new Error('unknown suite: ' + unknown);
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); BASE = 'http://127.0.0.1:' + server.address().port;
  const { chromium } = require('playwright');
  // second layer under ctx.route: no proxy, and no outside name resolves
  browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  for (const n of ONLY.length ? ONLY : Object.keys(suites)) await suites[n]();
  await browser.close(); server.close();
  const bad = results.filter((r) => !r.ok);
  console.log(`\n${results.length - bad.length} passed, ${bad.length} failed`);
  console.log('Outside requests stopped before leaving: ' + (Object.entries(blocked).map(([h, n]) => h + ' x' + n).join(', ') || 'none'));
  console.log('Screenshots and saved images: ' + OUT);
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error('RUN BROKE: ' + (e.stack || e)); process.exit(2); });
