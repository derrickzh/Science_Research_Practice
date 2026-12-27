// Screenshots of the function steps and Fill it in. Build first: npx vite build --mode test --outDir dist-test
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const out = process.argv[2] ?? 'docs/checkpoints/2b'; fs.mkdirSync(out, { recursive: true });
const server = await preview({ build: { outDir: 'dist-test' }, preview: { port: 4211, strictPort: true } }), U = 'http://localhost:4211/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const cards = JSON.parse(fs.readFileSync('content/cards/deep-limbic.json')), parts = JSON.parse(fs.readFileSync('public/assets/parts.json')).parts, id = (n) => parts.find((p) => p.unit === 'deep-limbic' && p.name === n).id;
const run = async (o, tag) => {
  const p = await (await b.newContext({ deviceScaleFactor: 2, viewport: { width: 1280, height: 800 }, ...o })).newPage(), shot = async (n) => { await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/${n}${tag}.png` }); };
  const open = async (h) => { await p.goto(U + h); await p.waitForFunction(() => window.lab?.stage.has('hippocampus.l')); await p.waitForTimeout(300); };
  await open(''); await shot('1-unit');
  await open('#/practice/type/corpus-callosum'); await p.keyboard.type('orp'); await shot('2-fill-it-in');
  await open('#/practice/cards/hippocampus'); await shot('3-card-front'); await p.keyboard.press('Space'); await shot('4-card-back');
  await open('#/practice/quiz/thalamus'); await p.locator('.option').first().waitFor(); const what = await p.locator('.letters.find').count(), texts = await p.locator('.option span').allInnerTexts(), good = what ? cards.thalamus.clues.role.text : 'Thalamus'; await shot('5-quiz');
  await p.keyboard.press(String(texts.findIndex((t) => t !== good) + 1)); await shot('6-quiz-wrong');
  await open('#/practice/match'); const names = await p.locator('[aria-label=Names] .tile').allInnerTexts(); for (const [i, n] of names.slice(0, 3).entries()) { await p.locator('[aria-label=Names] .tile').filter({ hasText: n }).first().click(); if (i < 2) await p.locator('[aria-label=Functions] .tile').filter({ hasText: cards[id(n)].clues.role.text }).click(); } await shot('7-match');
};
await Promise.all([run({ colorScheme: 'dark' }, ''), run({ colorScheme: 'light' }, '-light'), run({ colorScheme: 'dark', viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true }, '-phone')]);
await b.close(); await new Promise((r) => server.httpServer.close(r)); process.exit(0);
