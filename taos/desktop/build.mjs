// يبني نسخة ويندوز: npm run build   ويطلع المجلد والملف المضغوط في dist/
// ELECTRON_ZIPS=مجلد فيه ملفات Electron الجاهزة، إذا ما تبي ينزلها
import { packager } from '@electron/packager'; import { flipFuses, FuseVersion, FuseV1Options as F } from '@electron/fuses';
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const here = import.meta.dirname, out = path.join(here, 'dist'), tmp = path.join(out, 'app'), pkg = JSON.parse(fs.readFileSync(path.join(here, 'package.json')));
const plat = process.argv[2] || 'win32';
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
for (const f of ['main.js', 'preload.js', 'icon.ico']) fs.copyFileSync(path.join(here, f), path.join(tmp, f));
fs.cpSync(path.join(here, '../public'), path.join(tmp, 'public'), { recursive: true, filter: f => !/_headers$|og\.jpg$/.test(f) });
fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ name: pkg.name, productName: pkg.productName, version: pkg.version, main: pkg.main }));
const [dir] = await packager({ dir: tmp, out, name: 'Taos', platform: plat, arch: 'x64', electronVersion: pkg.devDependencies.electron, electronZipDir: process.env.ELECTRON_ZIPS, asar: true, prune: false, overwrite: true, icon: path.join(here, 'icon.ico'), appCopyright: '', win32metadata: { ProductName: 'طعوس', FileDescription: 'طعوس', CompanyName: 'Taos', OriginalFilename: 'Taos.exe' } });
const loc = path.join(dir, 'locales'); for (const f of fs.readdirSync(loc)) if (!/^(ar|en-US)\.pak$/.test(f)) fs.rmSync(path.join(loc, f));
await flipFuses(path.join(dir, plat === 'win32' ? 'Taos.exe' : 'Taos'), { version: FuseVersion.V1, [F.RunAsNode]: false, [F.EnableNodeOptionsEnvironmentVariable]: false, [F.EnableNodeCliInspectArguments]: plat !== 'win32', [F.OnlyLoadAppFromAsar]: true });
fs.rmSync(tmp, { recursive: true }); const name = `Taos-${pkg.version}-${plat}`, fin = path.join(out, 'Taos'); fs.renameSync(dir, fin);
if (plat === 'win32') execFileSync('zip', ['-qr9', name + '.zip', 'Taos'], { cwd: out });
console.log(fin);
