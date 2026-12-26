// node tools/shoot.mjs jobs.json outDir : renders each job in real Chromium. Dev-only.
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [jobs, out] = [JSON.parse(fs.readFileSync(process.argv[2])), process.argv[3]];
fs.mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: false, root: process.cwd(), logLevel: 'error', server: { port: 5199, fs: { allow: [process.cwd()] } } });
await server.listen();
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1100, height: 800 } });
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.log('[page]', m.text()));
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.goto('http://localhost:5199/tools/shot.html'); await p.waitForFunction('window.ready');
for (const j of jobs) {
  const info = await p.evaluate((o) => window.shot(o), j);
  await p.locator('canvas').screenshot({ path: `${out}/${j.name}.png` });
  console.log(j.name, JSON.stringify(info));
}
await b.close(); await server.close();
