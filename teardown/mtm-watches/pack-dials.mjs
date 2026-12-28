// dials/*.webp -> dials.js, so the page stays one offline file. Run after changing a dial image.
import fs from 'node:fs';
const dir = new URL('./dials/', import.meta.url);
const rows = fs.readdirSync(dir).filter((f) => f.endsWith('.webp')).sort().map((f) => `  ${f.slice(0, -5)}: 'data:image/webp;base64,${fs.readFileSync(new URL(f, dir)).toString('base64')}',`);
fs.writeFileSync(new URL('./dials.js', import.meta.url), `export default {\n${rows.join('\n')}\n};\n`);
