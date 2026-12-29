// Finds the parts that are too small or too hidden when the whole model is shown, and how much closer the main view must go. Writes content/closeness.json.
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { build, preview } from 'vite';
const PORT = 4231, FILE = 'content/closeness.json', atlas = JSON.parse(fs.readFileSync('public/assets/parts.json', 'utf8'));
const SIZES = [{ width: 1280, height: 800, least: 440 }, { width: 390, height: 780, least: 330 }], STEPS = [0.36, 0.44, 0.52, 0.62, 0.74, 0.88]; // a little stricter than e2e/visible.spec.ts
fs.writeFileSync(FILE, '{}\n'); // start from nothing, so an old list does not steer the new one
await build({ mode: 'test', logLevel: 'error', build: { outDir: 'dist-test' } });
const server = await preview({ build: { outDir: 'dist-test' }, preview: { port: PORT, strictPort: true } }), browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const found = {}, own = new Set(), jobs = atlas.units.flatMap((unit) => SIZES.map((size, k) => ({ unit, size, k })));
await Promise.all([0, 1, 2, 3].map(async () => { for (let job; (job = jobs.shift()); ) {
  const { unit, size, k } = job, page = await browser.newPage({ viewport: { width: size.width, height: size.height } }), parts = atlas.parts.filter((p) => p.unit === unit.id);
  await page.goto(`http://localhost:${PORT}/#/practice/${unit.id}/recall`); await page.waitForFunction((ids) => ids.every((m) => window.lab?.stage.has(m)), unit.solid); await page.waitForTimeout(500);
  const rows = await page.evaluate(({ parts, unit, steps, least }) => { const { stage, ...m } = window.lab; return parts.map((p) => {
    const view = m.mainView(p), ids = p.meshes.filter((x) => !p.camera.hide?.includes(x)); if (view.alone) return { id: p.id, zoom: steps[0] }; stage.paint(m.practiceLook(p, unit));
    for (const zoom of steps) { stage.view({ ...view, zoom }, false); const { seen, alone } = stage.measure(ids), score = Math.min(seen / least, seen / Math.max(1, alone) / 0.4); if (score >= 1) return { id: p.id, zoom }; }
    return { id: p.id, zoom: 0 }; }); }, { parts, unit, steps: STEPS, least: size.least });
  for (const r of rows) { if (r.zoom !== STEPS[0]) (found[r.id] ??= [STEPS[0], STEPS[0]])[k] = r.zoom; if (!r.zoom) own.add(r.id); }
  await page.close();
} }));
fs.writeFileSync(FILE, `{\n${atlas.parts.filter((p) => found[p.id]).map((p) => `  ${JSON.stringify(p.id)}: ${JSON.stringify(found[p.id])}`).join(',\n')}\n}\n`);
console.log(`${Object.keys(found).length} of ${atlas.parts.length} parts are shown closer.`); if (own.size) console.log(`Close-up of their own: ${[...own].join(', ')}`);
await browser.close(); await server.close(); process.exit(0);
