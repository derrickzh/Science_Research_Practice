// Everything around the rounds, for all units: the list, search, explore, and one question of each step.
import fs from 'node:fs';
import type { Card } from '../src/data/types';
import { atlas, expect, lit, ready, spot, still, test } from './app';
const cards = Object.assign({}, ...fs.readdirSync('content/cards').map((f) => JSON.parse(fs.readFileSync(`content/cards/${f}`, 'utf8')))) as Record<string, Card>;
const body = (page: Parameters<typeof lit>[0]) => page.waitForFunction(() => window.lab?.stage.has('body/cerebellum'));

test('the list: all units, levels, the model and the way back', async ({ page }) => {
  await page.goto('/#/units'); await body(page); await expect(page.locator('.units a')).toHaveCount(atlas.units.length);
  await page.getByText('Advanced', { exact: true }).click(); await expect(page.locator('.units a').first()).toContainText('40 parts'); await still(page);
  const at = await page.evaluate(() => { const r = document.querySelector('.view canvas')!.getBoundingClientRect(); for (let y = r.top; y < r.bottom; y += 4) for (let x = r.left; x < r.right; x += 4) if (window.lab.stage.pick(x, y) === 'body/lower-limb') return { x, y }; return null; });
  await page.mouse.move(at!.x, at!.y); await expect(page.locator('.units a.on')).toContainText('Lumbosacral'); await page.mouse.click(at!.x, at!.y); await page.getByRole('button', { name: 'Open the unit' }).click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Lumbosacral/);
  await page.getByRole('link', { name: 'All units' }).click(); await expect(page.locator('.units')).toBeVisible();
});

test('search reaches every unit, from the list and from Explore', async ({ page }) => {
  await page.goto('/#/units'); await body(page); await page.keyboard.press('/'); await page.keyboard.type('locus coeruleus'); await expect(page.locator('.flat li')).toHaveCount(1); await page.keyboard.press('Enter');
  await expect(page.locator('.card h2')).toHaveText('Caerulean nucleus'); await ready(page, 'brainstem'); expect((await lit(page, 'brainstem')).id).toBe('caerulean-nucleus');
  await page.keyboard.press('/'); await page.keyboard.type('sciatic'); await page.keyboard.press('Enter'); await expect(page.locator('.card h2')).toHaveText('Sciatic nerve'); await expect(page.locator('.crumbs')).toContainText('Lumbosacral'); await ready(page, 'lumbosacral-plexus');
  await page.keyboard.press('/'); await page.keyboard.type('zzzz'); await expect(page.locator('.tree [role=status]')).toContainText('No part matches');
});

test('a part of another unit can be picked, and a double-click opens its unit', async ({ page }) => {
  await page.goto('/#/explore/deep-limbic'); await ready(page); await page.getByRole('button', { name: 'Layers' }).click(); await page.getByRole('radiogroup', { name: 'Brainstem and cerebellum' }).getByText('Solid').click(); await ready(page, 'cerebellum'); await page.getByRole('button', { name: 'Layers' }).click(); await still(page);
  const at = (await spot(page, atlas.parts.find((p) => p.id === 'superior-semilunar-lobule')!))!; await page.mouse.click(at.x, at.y); await expect(page.locator('.card h2')).toHaveText('Superior semilunar lobule'); await expect(page.locator('.crumbs')).toContainText('Deep brain'); await expect(page.getByRole('button', { name: /Open its unit: Cerebellum/ })).toBeVisible();
  await page.getByRole('button', { name: 'Close the card' }).click(); await still(page); const again = (await spot(page, atlas.parts.find((p) => p.id === 'superior-semilunar-lobule')!))!;
  await page.mouse.dblclick(again.x, again.y); await expect(page).toHaveURL(/explore\/cerebellum\/superior-semilunar-lobule/); await expect(page.locator('.crumbs')).toContainText('Cerebellum');
});

for (const width of [800, 1000, 1280]) test(`a card leaves the structure and the tools free in a window of ${width} pixels`, async ({ page }) => {
  await page.setViewportSize({ width, height: 700 }); await page.goto('/#/explore/tracts/dentatothalamic-tract'); await ready(page, 'tracts'); await still(page);
  const at = await spot(page, atlas.parts.find((p) => p.id === 'dentatothalamic-tract')!), card = (await page.locator('.card').boundingBox())!, tools = (await page.locator('.tools').boundingBox())!;
  expect(at).not.toBeNull(); expect(at!.x).toBeLessThan(card.x); expect(at!.y).toBeLessThan(tools.y); expect(card.y + card.height).toBeLessThanOrEqual(tools.y); expect(tools.height).toBeLessThan(60);
});

for (const unit of atlas.units) test(`${unit.id}: explore, and one question of every step`, async ({ page }) => {
  test.setTimeout(120_000); const parts = atlas.parts.filter((p) => p.unit === unit.id), byName = (n: string) => parts.find((p) => p.name === n)!, open = async (h: string) => { await page.goto(`/#/${h}`); await ready(page, unit.id); };
  await open(`explore/${unit.id}`); await expect(page.locator('.tree .here')).toHaveText(unit.title); for (const k of 'glg') await page.keyboard.press(k); await expect(page.locator('.labels span').first()).toBeAttached({ timeout: 20_000 });
  const unsure = parts.find((p) => !cards[p.id]!.verified); if (unsure) { await open(`explore/${unit.id}/${unsure.id}`); await expect(page.locator('.unverified')).toBeVisible(); }
  await open(`unit/${unit.id}`); await expect(page.locator('.steps li')).toHaveCount(8);
  await open(`practice/${unit.id}/learn`); let p = await lit(page, unit.id); await expect(page.locator('.answer .letters')).toHaveCount(0); await page.keyboard.press('Tab'); await expect(page.locator('.answer .letters')).toContainText(p.name); expect(await page.locator('main').innerText()).not.toContain(cards[p.id]!.does); await page.keyboard.press('Enter'); await page.waitForTimeout(100); p = await lit(page, unit.id); await page.keyboard.type(p.name); await page.keyboard.press('Enter'); await expect(page.locator('.track')).toHaveAttribute('aria-label', /Named 1 of/);
  await open(`practice/${unit.id}/cards`); p = await lit(page, unit.id); await page.keyboard.press('Space'); await expect(page.locator('.flash')).toContainText(cards[p.id]!.does);
  await open(`practice/${unit.id}/find`); await still(page); p = byName(await page.locator('.letters.find').innerText()); const at = await spot(page, p); expect(at, p.name).not.toBeNull(); await page.mouse.click(at!.x, at!.y); await expect(page.getByRole('status')).toContainText(p.name);
  await open(`practice/${unit.id}/quiz`); await expect(page.locator('.option')).toHaveCount(4);
  await open(`practice/${unit.id}/recall`); p = await lit(page, unit.id); await page.keyboard.type(p.name); await page.keyboard.press('Enter'); await expect(page.locator('.track .yes, .end')).not.toHaveCount(0);
  await open(`practice/${unit.id}/match`); const names = await page.locator('[aria-label=Names] .tile').allInnerTexts(); await page.locator('[aria-label=Names] .tile').first().click(); await page.locator('[aria-label=Functions] .tile').filter({ has: page.getByText(cards[byName(names[0]!).id]!.clues!.role.text, { exact: true }) }).click(); await expect(page.getByRole('status')).toContainText(names[0]!);
  await open(`practice/${unit.id}/trace`); await still(page); const clue = await page.locator('.clue').innerText(); p = parts.find((q) => cards[q.id]!.verified && Object.values(cards[q.id]!.clues ?? {}).some((c) => c.text === clue))!; const there = await spot(page, p); expect(there, `${p.name}, from its function`).not.toBeNull(); await page.mouse.click(there!.x, there!.y); await expect(page.getByLabel('Name of the lit structure')).toBeFocused(); await page.keyboard.type(p.name); await page.keyboard.press('Enter'); await expect(page.locator('.track .yes, .end')).not.toHaveCount(0);
  await open(`practice/${unit.id}/both`); p = await lit(page, unit.id); await page.keyboard.type(p.name); await page.keyboard.press('Enter'); await page.locator('.option').filter({ has: page.getByText(cards[p.id]!.clues!.role.text, { exact: true }) }).click(); await expect(page.locator('.track .yes, .end')).not.toHaveCount(0);
});
