// Builds the version that runs as a private page on claude.ai, into dist-page.
// That host serves no .glb files, so each model travels as JSON: { "glb": "<base64>" }.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
fs.rmSync('dist-page', { recursive: true, force: true });
execSync('npx vite build --outDir dist-page', { stdio: 'inherit', env: { ...process.env, VITE_PACKED: '1' } });
const dir = 'dist-page/assets';
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.glb'))) { fs.writeFileSync(`${dir}/${f}.json`, JSON.stringify({ glb: fs.readFileSync(`${dir}/${f}`).toString('base64') })); fs.rmSync(`${dir}/${f}`); }
fs.writeFileSync('dist-page/index.html', fs.readFileSync('dist-page/index.html', 'utf8').replaceAll('.glb"', '.glb.json"'));
const files = fs.readdirSync('dist-page', { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => ({ as: `${f.parentPath}/${f.name}`.replace('dist-page/', ''), path: fs.realpathSync(`${f.parentPath}/${f.name}`) }));
console.log(JSON.stringify(files)); console.log(files.length, 'files', (files.reduce((n, f) => n + fs.statSync(f.path).size, 0) / 1e6).toFixed(1), 'MB');
