// Shared by the dev scripts: Vite server + headless Chromium with software WebGL.
import { createServer } from 'vite';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
export async function open(page, n = 1, scale = 1) {
  const server = await createServer({ configFile: false, root: process.cwd(), logLevel: 'error', publicDir: false, server: { port: 0 }, optimizeDeps: { include: ['three', 'three/examples/jsm/loaders/GLTFLoader.js'] } });
  await server.listen(); const url = server.resolvedUrls.local[0] + page;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  const one = async () => { const p = await b.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: scale });
    p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(url); await p.waitForFunction('window.ready', null, { timeout: 60000 }); return p; };
  const pages = [await one()]; pages.push(...(await Promise.all(Array.from({ length: n - 1 }, one))));
  return { pages, errors, close: async () => { await b.close(); await server.close(); } };
}
