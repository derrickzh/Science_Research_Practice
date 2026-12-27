// Screenshots of the app for docs/checkpoints/2. Usage: node tools/app-shots.mjs [out folder]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const out = process.argv[2] ?? 'docs/checkpoints/2'; fs.mkdirSync(out, { recursive: true });
const server = await preview({ build: { outDir: 'dist-test' }, preview: { port: 4211, strictPort: true } }), U = 'http://localhost:4211/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = async (o) => { const p = await (await b.newContext({ deviceScaleFactor: 2, viewport: { width: 1280, height: 800 }, ...o })).newPage(); p.open = async (h) => { await p.goto(U + h); await p.waitForFunction(() => window.lab?.stage.has('hippocampus.l')); await p.waitForTimeout(1600); }; p.shot = (n) => p.screenshot({ path: `${out}/${n}.png` }); return p; };
const dark = { colorScheme: 'dark' }, light = { colorScheme: 'light' }, phone = { ...dark, viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true };
await Promise.all([
  (async () => { const p = await page(dark); await p.open(''); await p.shot('1-unit'); await p.open('#/explore/hippocampus'); await p.shot('2-explore-card');
    await p.open('#/explore'); await p.keyboard.press('Escape'); await p.open('#/explore'); await p.keyboard.press('g'); await p.keyboard.press('l'); await p.locator('input[type=range]').focus(); for (let i = 0; i < 45; i++) await p.keyboard.press('ArrowRight'); await p.waitForTimeout(2000); await p.shot('3-explore-groups'); })(),
  (async () => { const p = await page(dark); await p.open('#/practice/type/amygdaloid-body'); await p.keyboard.type('amygd'); await p.waitForTimeout(200); await p.shot('4-fill-it-in');
    await p.open('#/practice/find/amygdaloid-body'); await p.shot('5-find-it'); const at = await p.evaluate(() => { for (let y = 60; y < 580; y += 8) for (let x = 100; x < 1200; x += 8) if (window.lab.stage.pick(x, y) === 'putamen.l') return [x + 6, y + 6]; }); await p.mouse.click(...at); await p.waitForTimeout(1200); await p.shot('6-find-it-wrong'); })(),
  (async () => { const p = await page(light); await p.open('#/practice/test/caudate-nucleus'); await p.keyboard.press('?'); await p.keyboard.type('putamen'); await p.keyboard.press('Enter'); await p.waitForTimeout(500); await p.shot('7-test-it-light');
    for (let i = 0; i < 12 && !(await p.locator('.end').count()); i++) { const lit = await p.evaluate(async () => { const { partView, ...l } = window.lab, on = [...l.stage.look].filter(([, v]) => v.kind === 'lit').map(([k]) => k), a = await (await fetch('/assets/parts.json')).json(); return a.parts.find((q) => q.unit === 'deep-limbic' && q.meshes.filter((m) => !q.camera.hide?.includes(m)).sort().join() === on.sort().join()).name; }); if (i === 4) { await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); } else await p.keyboard.type(lit); await p.waitForTimeout(150); } await p.waitForTimeout(1200); await p.shot('8-end-light'); })(),
  (async () => { const p = await page(phone); await p.open(''); await p.shot('9-phone-unit'); await p.open('#/explore/fornix'); await p.shot('10-phone-explore'); await p.open('#/practice/test/caudate-nucleus'); await p.shot('11-phone-test'); })(),
]);
await b.close(); await new Promise((r) => server.httpServer.close(r)); process.exit(0);
