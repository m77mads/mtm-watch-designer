// نسخة الكمبيوتر: نفس ملفات اللعبة من داخل البرنامج، بدون متصفح ولا نت
'use strict';
const { app, BrowserWindow, Menu, ipcMain, protocol, screen, session } = require('electron'), fs = require('fs'), path = require('path');
const ROOT = fs.existsSync(path.join(__dirname, 'public')) ? path.join(__dirname, 'public') : path.join(__dirname, '..', 'public'), HOME = 'app://taos/';
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');   // يد التحكم ما تنحسب ضغطة، والصوت لازم يشتغل معها
app.commandLine.appendSwitch('force_high_performance_gpu');                    // اللابتوب أبو كرتين يستخدم القوي
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

let win = null; const prefs = () => path.join(app.getPath('userData'), 'window.json');
const load = () => { try { return JSON.parse(fs.readFileSync(prefs(), 'utf8')); } catch { return {}; } }, store = o => { try { fs.writeFileSync(prefs(), JSON.stringify(o)); } catch { } };

async function serve(req) {
  const u = new URL(req.url), f = path.normalize(path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname))), type = TYPE[path.extname(f)];
  if (u.host !== 'taos' || !f.startsWith(ROOT + path.sep) || !type) return new Response('', { status: 404 });
  try { return new Response(await fs.promises.readFile(f), { headers: { 'content-type': type, 'content-security-policy': CSP, 'x-content-type-options': 'nosniff' } }); } catch { return new Response('', { status: 404 }); }
}
function full(v) { win.setFullScreen(v); store({ full: v }); }
function open() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({ width: Math.min(1280, width), height: Math.min(760, height), minWidth: 820, minHeight: 480, title: 'طعوس', icon: path.join(__dirname, 'icon.ico'), backgroundColor: '#1b120d', show: false, fullscreen: load().full !== false, webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } });
  win.once('ready-to-show', () => win.show()); win.on('closed', () => { win = null; app.quit(); });
  const wc = win.webContents; let died = 0;
  wc.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && !k.isAutoRepeat && (k.key === 'F11' || (k.alt && k.key === 'Enter'))) { e.preventDefault(); full(!win.isFullScreen()); } });
  wc.on('render-process-gone', (e, d) => { if (d.reason !== 'clean-exit' && Date.now() - died > 30000) { died = Date.now(); wc.reload(); } });
  win.loadURL(HOME);
}
// ولا صفحة غريبة تنفتح داخل البرنامج. الخصوصية والشروط نافذة صغيرة من ملفاتنا
app.on('web-contents-created', (e, wc) => {
  wc.on('will-navigate', (ev, url) => { if (!url.startsWith(HOME)) ev.preventDefault(); });
  wc.setWindowOpenHandler(({ url }) => url.startsWith(HOME) ? { action: 'allow', overrideBrowserWindowOptions: { width: 720, height: 680, fullscreen: false, autoHideMenuBar: true, parent: win, webPreferences: { preload: undefined, contextIsolation: true, sandbox: true, spellcheck: false } } } : { action: 'deny' });
});
if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null); protocol.handle('app', serve); session.defaultSession.setSpellCheckerEnabled(false); session.defaultSession.setPermissionRequestHandler((wc, p, done) => done(p === 'clipboard-sanitized-write'));
    ipcMain.on('full', () => win && full(!win.isFullScreen())); ipcMain.on('quit', () => app.quit()); open();
  });
}
