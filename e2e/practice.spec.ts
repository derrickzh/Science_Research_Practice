import type { Page } from '@playwright/test';
import json from '../content/cards/deep-limbic.json' with { type: 'json' };
import type { Card, Part } from '../src/data/types';
import { atlas, expect, lit, question, ready, spot, still, test, deep } from './app';
const cards = json as unknown as Record<string, Card>;

const box = (page: Page) => page.locator('.answer input'), panel = (page: Page) => page.locator('.answer').innerText();
/** Place and function are learned apart: a naming step says nothing about what a part does. */
const noFunction = async (page: Page, p: Part) => { const said = await page.locator('main').innerText(), c = cards[p.id]!; for (const line of [c.does, c.link, c.clues?.role.text, c.clues?.harm?.text]) if (line) expect(said).not.toContain(line); };
/** Nothing on the page, seen or read aloud, may tell the name or a letter of it. */
async function noGiveaway(page: Page, part: Part) {
  const said = (await page.locator('main').evaluate((m) => (m as HTMLElement).innerText + ' ' + [...m.querySelectorAll('[aria-label], [title], [placeholder]')].map((e) => ['aria-label', 'title', 'placeholder'].map((a) => e.getAttribute(a) ?? '').join(' ')).join(' '))).toLowerCase();
  expect(said).not.toMatch(new RegExp(`\\b${part.name.toLowerCase().replace(/[^a-z0-9 ]/g, '.')}\\b`)); /* whole words: the answer before may be the hypothalamus */ expect(await page.locator('.answer .letters, .answer [class*=blank], .answer [class*=given]').count()).toBe(0);
}

test('Learn it: a full round with the keyboard only, one miss, saved after a reload', async ({ page }) => {
  await page.goto('/#/unit/deep-limbic'); await ready(page);
  await page.getByRole('button', { name: 'Start Learn it' }).focus(); await page.keyboard.press('Enter');
  const met: string[] = [], asked: string[] = [], seen = new Set<string>(); let missed = '', known = '';
  for (let turn = 0; !(await page.locator('.end').count()); turn++) {
    expect(turn).toBeLessThan(30); const part = await lit(page); await expect(box(page)).toBeFocused();
    await noGiveaway(page, part); await noFunction(page, part); // a new part is asked before its name is shown
    if (!met.includes(part.id)) {
      met.push(part.id); if (met.length === 1) { known = part.id; await page.keyboard.type(part.name); await page.waitForTimeout(60); if (await box(page).inputValue()) await page.keyboard.press('Enter'); await expect(page.locator('.track')).toHaveAttribute('aria-label', 'Named 1 of 7'); continue; }
      if (met.length === 2) { await page.keyboard.type('zebra'); await page.keyboard.press('Enter'); await expect(page.getByRole('status')).toContainText('Not that one'); } else await page.keyboard.press('Tab');
      await expect(page.locator('.answer .letters')).toContainText(part.name); await noFunction(page, part); await page.keyboard.press('Enter'); await expect(page.locator('.answer .letters')).toHaveCount(0); continue;
    }
    expect(asked.at(-1)).not.toBe(part.id); if (part.id !== known) seen.add(part.id);
    asked.push(part.id);
    if (!missed) { missed = part.name; await page.keyboard.press('Tab'); await expect(page.locator('.answer .letters')).toContainText(part.name); await page.keyboard.press('Enter'); await expect(page.locator('.answer .letters', { hasText: part.name })).toHaveCount(0); continue; }
    const before = await panel(page); await page.keyboard.type(part.name); await page.waitForTimeout(60); if ((await box(page).count()) && (await box(page).inputValue())) await page.keyboard.press('Enter'); await expect.poll(() => page.locator('main').innerText()).not.toContain(before);
  }
  expect(met).toHaveLength(7); expect(seen.size).toBe(6); await expect(page.getByRole('heading', { name: '6 of 7 named without a miss' })).toBeVisible(); await expect(page.locator('.missed li')).toHaveText([missed]);
  await page.goto('/#/unit/deep-limbic'); await page.reload(); await expect(page.getByRole('progressbar', { name: 'Learn it progress' })).toHaveAttribute('aria-valuenow', '7');
});

test('Test it: a full round with the keyboard, no clue to the name, a shown answer, a wrong name and a typo, then retry misses', async ({ page }) => {
  await page.goto('/#/practice/deep-limbic/recall'); await ready(page);
  const missed: string[] = [];
  for (let i = 1; i <= 10; i++) {
    await expect(page.locator('.track')).toHaveAttribute('aria-label', `Question ${i} of 10`);
    const part = await lit(page), status = page.getByRole('status'); await expect(page.getByLabel('Name of the lit structure')).toBeFocused(); await noFunction(page, part); await noGiveaway(page, part);
    if (!missed.length) { await page.keyboard.press('Tab'); await expect(page.locator('.answer .letters')).toContainText(part.name); await page.keyboard.press('Enter'); missed.push(part.name); continue; }
    else if (missed.length === 1) { const other = deep.find((p) => p.name === (part.name === 'Putamen' ? 'Thalamus' : 'Putamen'))!; await page.keyboard.type(other.name); await page.keyboard.press('Enter'); await expect(status).toContainText(`not the ${other.name.toLowerCase()}`); missed.push(part.name); }
    else if (part.name.length > 9) { await page.keyboard.type(part.name.slice(0, 4) + part.name.slice(5)); await page.keyboard.press('Enter'); if (i < 10) { await expect(status).toContainText(part.name); } continue; }
    await page.keyboard.type(part.name); await page.waitForTimeout(60); if (!(await page.locator('.end').count()) && (await question(page)) === i) await page.keyboard.press('Enter'); // a short name, or one that begins a longer one, waits for Enter
  }
  await expect(page.locator('.end h2')).toContainText('8 of 10'); await expect(page.locator('.missed li')).toHaveText(missed);
  await page.keyboard.press('Enter'); await expect(page.locator('.missed li')).toHaveCount(2); // an Enter out of habit does not skip the result
  await page.waitForTimeout(1000); await page.keyboard.press('Enter'); await expect(page.locator('.track')).toHaveAttribute('aria-label', 'Question 1 of 2');
  await page.goto('/#/unit/deep-limbic'); await expect(page.getByRole('progressbar', { name: 'Test it progress' })).toHaveAttribute('aria-valuenow', '8');
});

test('Find it: a full round with the mouse, one wrong click', async ({ page }) => {
  await page.goto('/#/practice/deep-limbic/find'); await ready(page);
  for (let i = 1; i <= 10; i++) {
    await expect(page.locator('.track')).toHaveAttribute('aria-label', `Question ${i} of 10`); await still(page);
    const name = await page.locator('.letters.find').innerText(), part = deep.find((p) => p.name === name)!;
    if (i === 2) {
      let wrong = null, other; for (other of deep.filter((p) => p.level === 1 && !p.meshes.some((m) => part.meshes.includes(m)))) if ((wrong = await spot(page, other))) break;
      await page.mouse.click(wrong!.x, wrong!.y); await expect(page.getByRole('status')).toContainText(/You clicked the .*\. This is the /); expect((await lit(page)).name).toBe(name); await page.keyboard.press('Enter'); continue;
    }
    const at = await spot(page, part); expect(at, `${name} can be clicked`).not.toBeNull(); await page.mouse.click(at!.x, at!.y);
  }
  await expect(page.locator('.end h2')).toContainText('9 of 10');
});

test('Find it: a full round with the keyboard only', async ({ page }) => {
  await page.goto('/#/practice/deep-limbic/find'); await ready(page);
  for (let i = 1; i <= 10; i++) {
    await expect(page.locator('.track')).toHaveAttribute('aria-label', `Question ${i} of 10`);
    const name = await page.locator('.letters.find').innerText(), part = deep.find((p) => p.name === name)!;
    for (let k = 0; ; k++) { expect(k, `${name} can be reached with the arrow keys`).toBeLessThan(40); await page.keyboard.press('ArrowRight'); const on = await page.evaluate(() => [...window.lab.stage.look].filter(([, p]) => p.kind === 'miss').map(([id]) => id)); if (on.length && on.every((m) => part.meshes.includes(m))) break; }
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('.end h2')).toContainText('10 of 10');
});

for (const [name, width, height] of [['laptop', 1280, 720], ['phone', 390, 780]] as const) test(`naming steps fit on a ${name}, and show where a small part sits`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  for (const step of ['learn/pineal-gland', 'recall']) {
    await page.goto(`/#/practice/deep-limbic/${step}`); await ready(page); await still(page);
    for (const el of await page.locator('.answer :is(input, button, .letters)').all()) { const b = (await el.boundingBox())!; expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(width); expect(b.y + b.height).toBeLessThanOrEqual(height); }
    expect((await page.locator('.view canvas').first().boundingBox())!.height).toBeGreaterThan(height * 0.4);
  }
  await page.goto('/#/practice/deep-limbic/learn/pineal-gland'); await ready(page); for (let i = 0; i < 2; i++) { await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); } expect((await lit(page)).id).toBe('pineal-gland'); const small = page.getByRole('img', { name: 'Where the lit structure sits' }); await expect(small).toBeVisible();
  const amber = () => small.evaluate((c: HTMLCanvasElement) => { const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height); let n = 0; for (let i = 0; i < data.length; i += 4) if (data[i]! > 200 && data[i + 1]! > 110 && data[i + 2]! < 110) n++; return n; });
  await expect.poll(amber).toBeGreaterThan(200);
});

test('installing: offered on the front page where Claude can do it, and gone once it is done', async ({ page }) => {
  await page.goto('/#/units'); await expect(page.locator('.units')).toBeVisible(); await expect(page.locator('.install')).toHaveCount(0);
  await page.addInitScript(() => { Object.assign(window, { claude: { use: async (n: string) => (n === 'desktop' ? { install: { state: async () => localStorage.getItem('mock') ?? 'available', request: async () => { localStorage.setItem('mock', 'installed'); return 'installed'; } } } : null) } }); });
  await page.reload(); await page.getByRole('button', { name: 'Install as an app' }).click(); await expect(page.locator('.install')).toHaveText('NeuroAtlas is now in your Applications.'); await page.reload(); await expect(page.locator('.units')).toBeVisible(); await expect(page.locator('.install')).toHaveCount(0);
});

test('Find it: a click or tap just beside a thin nerve counts', async ({ browser }) => {
  for (const touch of [false, true]) {
    const page = await (await browser.newContext({ hasTouch: touch, viewport: touch ? { width: 390, height: 780 } : { width: 1280, height: 800 } })).newPage(), nerve = atlas.parts.find((p) => p.id === 'long-thoracic-nerve')!;
    await page.goto('/#/practice/brachial-plexus/find/long-thoracic-nerve'); await ready(page, 'brachial-plexus'); await still(page); await expect(page.locator('.letters.find')).toHaveText(nerve.name);
    const at = await page.evaluate(({ meshes, gap }) => { const r = document.querySelector('.view canvas')!.getBoundingClientRect(), { stage } = window.lab, on = (x: number, y: number) => meshes.includes(stage.pick(x, y) ?? ''); for (let y = r.top + 2; y < r.bottom; y += 2) for (let x = r.left + gap; x < r.right - gap; x += 1) if (on(x, y) && !on(x - gap, y)) return { x: x - gap, y }; return null; }, { meshes: nerve.meshes, gap: touch ? 7 : 3 });
    expect(at).not.toBeNull(); if (touch) await page.touchscreen.tap(at!.x, at!.y); else await page.mouse.click(at!.x, at!.y); await expect(page.getByRole('status')).toContainText(nerve.name); await expect(page.getByRole('status')).not.toContainText('You clicked'); await page.close();
  }
});
