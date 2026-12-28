// Screenshots of the app. Build first: npx vite build --mode test --outDir dist-test. Usage: node tools/app-shots.mjs [out folder] [units]
// With "units": every unit's page and explore view, small, for a quick look at all of them.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const out = process.argv[2] ?? 'docs/checkpoints/3', all = process.argv[3] === 'units'; fs.mkdirSync(out, { recursive: true });
const server = await preview({ build: { outDir: 'dist-test' }, preview: { port: 4211, strictPort: true } }), U = 'http://localhost:4211/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const { units } = JSON.parse(fs.readFileSync('public/assets/parts.json'));
const page = async (o = {}) => {
  const p = await (await b.newContext({ deviceScaleFactor: all ? 1 : 2, viewport: { width: 1280, height: 800 }, colorScheme: 'dark', ...o })).newPage(); p.on('console', (m) => m.type() === 'error' && console.log(m.text()));
  p.open = async (h) => { const u = units.find((x) => x.id === h.split('/')[2]); await p.goto(U + h); await p.waitForFunction((ids) => ids.every((i) => window.lab?.stage.has(i)), u ? u.solid : ['body/brainstem']); await p.waitForTimeout(1500); };
  p.shot = async (n, wait = 0) => { await p.waitForTimeout(wait); await p.screenshot({ path: `${out}/${n}.png` }); }; return p;
};
const light = { colorScheme: 'light' }, phone = { viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true };
if (all) {
  const jobs = units.flatMap((u) => [['unit', 'g', {}], ['explore', 'g', {}], ['explore', 'l', light], ['unit', '', phone]].map(([s, k, o], i) => async () => { const p = await page(o); await p.open(`#/${s}/${u.id}`); if (s === 'explore') await p.keyboard.press(k); await p.shot(`${String(u.order).padStart(2, '0')}-${u.id}-${i}`, 900); await p.context().close(); }));
  await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift()); ) await j(); }));
} else await Promise.all([
  (async () => { const p = await page(); await p.open('#/'); await p.shot('1-home'); await p.keyboard.press('/'); await p.keyboard.type('median'); await p.shot('2-search', 300);
    await p.open('#/unit/brainstem'); await p.shot('3-unit'); await p.open('#/explore/cranial-nerves/vagus-nerve'); await p.shot('4-explore-nerve'); await p.open('#/explore/brainstem'); await p.keyboard.press('g'); await p.shot('5-explore-groups', 600); })(),
  (async () => { const p = await page(); await p.open('#/practice/spinal-cord/learn/lateral-corticospinal-tract'); await p.shot('6-learn-meet', 300); for (let i = 0; i < 3; i++) await p.keyboard.press('Enter'); await p.shot('6-learn-ask', 1200); await p.keyboard.press('Tab'); await p.shot('6-learn-shown', 300); await p.open('#/practice/lobes-gyri/find/precentral-gyrus'); await p.shot('7-find-gyrus'); await p.open('#/practice/brachial-plexus/cards/radial-nerve'); await p.keyboard.press('Space'); await p.shot('8-card-nerve', 1200); })(),
  (async () => { const p = await page(light); await p.open('#/practice/tracts/recall'); await p.shot('9-test-tract-light', 600); await p.keyboard.press('?'); await p.shot('9-test-helped', 300); await p.open('#/explore/cerebellum/dentate-nucleus'); await p.shot('10-explore-light'); await p.open('#/practice/ventricles-meninges/match'); await p.locator('[aria-label=Names] .tile').first().click(); await p.shot('11-match-light', 1200); })(),
  (async () => { const p = await page(phone); await p.open('#/'); await p.shot('12-phone-home'); await p.open('#/explore/lumbosacral-plexus/sciatic-nerve'); await p.shot('13-phone-explore'); await p.open('#/practice/cerebellum/quiz'); await p.shot('14-phone-quiz', 900); await p.open('#/practice/deep-limbic/learn'); await p.shot('15-phone-learn', 900); for (let i = 0; i < 3; i++) await p.keyboard.press('Enter'); await p.shot('16-phone-ask', 900); await p.open('#/practice/deep-limbic/recall'); await p.shot('17-phone-test', 900); })(),
]);
await b.close(); await new Promise((r) => server.httpServer.close(r)); process.exit(0);
