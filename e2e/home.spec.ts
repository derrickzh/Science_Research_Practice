import fs from 'node:fs';
import type { Page } from '@playwright/test';
import type { Card } from '../src/data/types';
import { addDays, dayOf } from '../src/logic/days';
import { atlas, expect, lit, question, ready, spot, still, test } from './app';
const cards: Record<string, Card> = Object.assign({}, ...fs.readdirSync('content/cards').map((f) => JSON.parse(fs.readFileSync(`content/cards/${f}`, 'utf8'))));
const basics = atlas.parts.filter((p) => p.level === 1), cerebellum = basics.filter((p) => p.unit === 'cerebellum'), today = () => dayOf(Date.now()), ago = (n: number) => addDays(today(), -n), noon = (d: string) => new Date(`${d}T12:00:00`).getTime();
const answer = (day: string, partId: string, mode = 'recall', clean = true, ms = 8000, k = 0) => ({ partId, mode, unit: atlas.parts.find((p) => p.id === partId)!.unit, passed: clean, clean, hints: 0, revealed: !clean, wrong: 0, ms, at: noon(day) + k * 1000, day });
type Seed = { answers?: object[]; rounds?: object[]; values?: Record<string, unknown> };
/** Starts from a saved copy, loaded the way I would load one. */
async function from(page: Page, { answers = [], rounds = [], values = {} }: Seed) {
  const all = { setup: true, ...values }, copy = { app: 'NeuroAtlas', version: 1, savedAt: Date.now(), answers, rounds, values: Object.fromEntries(Object.entries(all).map(([k, value]) => [k, { value, at: Date.now() }])) };
  await page.goto('/#/settings'); await page.getByLabel('Copy to load').setInputFiles({ name: 'copy.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copy)) });
  await expect(page.locator('.field [role=status]')).toContainText(answers.length ? `Added ${answers.length}` : 'Nothing new'); await page.goto('/#/'); await expect(page.locator('.tabs')).toBeVisible();
}
const unitNow = async (page: Page) => { const title = await page.locator('.from').innerText(), u = atlas.units.find((x) => x.title === title)!; await ready(page, u.id); return u.id; };
/** Answers the question on screen in a round that mixes kinds, and says which kind it was. */
async function reply(page: Page, how: 'keys' | 'mouse', right = true) {
  const unit = await unitNow(page), n = await question(page), parts = atlas.parts.filter((p) => p.unit === unit), options = page.locator('.option span'), moved = async () => (await page.locator('.end').count()) > 0 || (await question(page)) !== n;
  let kind: string; const heading = (await page.locator(".letters.find").count()) ? await page.locator(".letters.find").innerText() : "";
  if (await options.count()) {
    kind = 'quiz'; const what = await page.locator('.letters.find').count(), want = what ? cards[parts.find((p) => p.name === heading)!.id]!.clues!.role.text : '', texts = await options.allInnerTexts(), clue = what ? '' : await page.locator('.clue').innerText();
    const at = what ? texts.indexOf(want) : texts.findIndex((t) => atlas.parts.some((p) => p.name === t && Object.values(cards[p.id]!.clues ?? {}).some((c) => c.text === clue))), use = right ? at : (at + 1) % texts.length; expect(at, texts.join(' | ')).toBeGreaterThanOrEqual(0);
    if (how === 'keys') await page.keyboard.press(String(use + 1)); else await page.locator('.option').nth(use).click();
  } else if (await page.getByLabel('Name of the lit structure').count()) { kind = 'recall'; await page.keyboard.type(right ? (await lit(page, unit)).name : 'nothing'); await page.waitForTimeout(60); if (!(await moved())) await page.keyboard.press('Enter'); }
  else if (await page.locator('.clue').count()) { kind = 'write'; const clue = await page.locator('.clue').innerText(); await page.keyboard.type(parts.find((p) => Object.values(cards[p.id]!.clues ?? {}).some((c) => c.text === clue))!.name); }
  else {
    kind = 'find'; const p = parts.find((q) => q.name === heading)!;
    if (how === 'mouse' && right) { await still(page); const at = await spot(page, p); expect(at, p.name).not.toBeNull(); await page.mouse.click(at!.x, at!.y); } else await page.keyboard.press('Tab');
  }
  await page.waitForTimeout(80); if (!(await moved())) { if (!right && kind === 'recall') await page.keyboard.press('Tab'); await page.waitForTimeout(40); await page.keyboard.press('Enter'); }
  await expect.poll(moved).toBe(true); return kind;
}

test('A new browser: front page, setup with the keyboard, and a plan that follows it', async ({ page }) => {
  await page.goto('/'); const start = page.getByRole('button', { name: 'Start', exact: true }); await expect(start).toBeFocused(); await expect(page.locator('.typed')).toHaveText('Precentral gyrus'); expect((await lit(page, 'lobes-gyri')).id).toBe('precentral-gyrus');
  await page.keyboard.press('Enter'); await expect(page.locator('h1')).toHaveText('Set up your plan');
  await page.getByRole('radio', { name: '15' }).focus(); await page.keyboard.press('Space'); await page.getByRole('radio', { name: /Detailed/ }).focus(); await page.keyboard.press('Space');
  const unit = page.getByRole('checkbox', { name: 'Cranial nerves I to XII' }); await unit.focus(); await page.keyboard.press('Space'); await expect(unit).toBeChecked(); await page.getByRole('button', { name: 'Start learning' }).press('Enter');
  await expect(page.locator('.now')).toContainText('15 minutes today'); await expect(page.locator('.start .btn')).toHaveText('Start: Learn it, Cranial nerves I to XII'); await expect(page.locator('.next-steps li')).toHaveCount(5); await expect(page.locator('.plan h2')).toContainText('Detailed, 0% done');
  await page.reload(); await expect(page.locator('.now')).toContainText('15 minutes today'); // and not the front page
  await page.locator('.wordmark').click(); await expect(page.locator('.welcome h1')).toHaveText('NeuroAtlas'); await start.click(); await expect(page.locator('.now')).toBeVisible();
});
test('Setup can be skipped, and the main button starts the first step', async ({ page }) => {
  await page.goto('/#/setup'); await page.getByRole('button', { name: 'Skip' }).click(); await expect(page.locator('.now')).toContainText('10 minutes today'); await expect(page.locator('.start .btn')).toHaveText('Start: Learn it, Lobes and gyri');
  await page.locator('.start .btn').click(); await expect(page.locator('.top h1')).toContainText('Learn it');
});

test('Reviews: due parts come first, and a round of them by keyboard clears them', async ({ page }) => {
  test.setTimeout(90_000); const ids = cerebellum.slice(0, 3).map((p) => p.id); await from(page, { answers: ids.flatMap((id, k) => ['recall', 'find', 'quiz'].map((m) => answer(ago(12), id, m, true, 8000, k))) });
  await expect(page.locator('.start .btn')).toHaveText('Start: Reviews'); await expect(page.locator('.start')).toContainText('9 reviews are due'); await page.locator('.start .btn').focus(); await page.keyboard.press('Enter');
  const kinds = []; for (let i = 0; i < 9; i++) kinds.push(await reply(page, 'keys', i !== 4)); expect(new Set(kinds.map((k) => (k === 'write' ? 'quiz' : k)))).toEqual(new Set(['recall', 'find', 'quiz']));
  await expect(page.locator('.end h2')).toContainText('still known'); await expect(page.locator('.end')).toContainText('of 10 minutes today'); await page.getByRole('button', { name: 'Back to Today' }).first().click();
  await expect(page.locator('.start .btn')).not.toContainText('Reviews'); await expect(page.locator('.line')).toContainText('Daily 10');
});

test('Daily 10: the same ten after a reload, by mouse and then by keyboard, once a day', async ({ page }) => {
  test.setTimeout(120_000); await from(page, {}); await page.getByRole('button', { name: 'Start the Daily 10' }).click(); await expect(page.locator('.track')).toHaveAttribute('aria-label', 'Question 1 of 10');
  const asked = () => page.evaluate(() => new Promise<string>((done) => { const r = indexedDB.open('neuroatlas'); r.onsuccess = () => { const db = r.result, s = [...db.objectStoreNames].find((n) => /setting|value/.test(n))!, g = db.transaction(s).objectStore(s).getAll(); g.onsuccess = () => { db.close(); done(JSON.stringify((g.result as { key?: string; id?: string; value: unknown }[]).find((v) => JSON.stringify(v).includes('"asked"')))); }; }; }));
  const before = await asked(); expect(before).toContain('partId'); for (let i = 0; i < 4; i++) await reply(page, 'mouse', i !== 1);
  await page.keyboard.press('Escape'); await expect(page.locator('.line')).toContainText('4 of 10 answered'); await page.reload(); await page.getByRole('button', { name: 'Continue the Daily 10' }).click(); await expect(page.locator('.track')).toHaveAttribute('aria-label', 'Question 1 of 6');
  for (let i = 0; i < 6; i++) await reply(page, 'keys'); await expect(page.locator('.end h2')).toBeVisible(); await page.getByRole('button', { name: 'Back to Today' }).first().click();
  const line = await page.locator('.line p').innerText(); expect(line).toMatch(/^\d+ of 10 right today/); await expect(page.locator('.now')).toContainText('1-day streak'); expect(await asked()).toBe(before);
  await page.getByRole('button', { name: 'Repeat the Daily 10' }).click(); await expect(page.locator('.track')).toHaveAttribute('aria-label', 'Question 1 of 10'); await reply(page, 'keys'); await page.keyboard.press('Escape'); await expect(page.locator('.line p')).toHaveText(line); // a repeat leaves the result alone
  await page.goto('/#/progress'); await expect(page.locator('.calendar .today.done')).toHaveCount(1);
  await page.clock.setFixedTime(noon(addDays(today(), 1))); await page.reload(); await page.goto('/#/'); await expect(page.locator('.line p')).not.toHaveText(line); await expect(page.locator('.now')).toContainText('1-day streak'); await expect(page.locator('.now b')).toHaveText('0');
});

test('A date that is too close is said plainly, and every setting keeps my progress', async ({ page }) => {
  const done = cerebellum.flatMap((p) => [answer(ago(5), p.id), answer(ago(4), p.id)]); await from(page, { answers: done, values: { target: addDays(today(), 12) } });
  await expect(page.locator('.target.warn')).toContainText('10 minutes a day is not enough'); const use = page.getByRole('button', { name: /^Use \d+ minutes a day$/ }), n = /\d+/.exec(await use.innerText())![0]; await use.click(); await expect(page.locator('.now')).toContainText(`${n} minutes today`); await expect(page.locator('.target.warn')).toHaveCount(0);
  await page.goto('/#/units'); const row = page.locator('.units li', { hasText: 'Cerebellum' }); await expect(row).toContainText(`${cerebellum.length} mastered`);
  await page.getByRole('button', { name: 'Settings' }).click(); await page.getByRole('radio', { name: 'Other' }).check({ force: true }); await page.getByRole('spinbutton', { name: 'Minutes' }).fill('25'); await page.getByRole('radio', { name: /Detailed/ }).check({ force: true }); await page.getByRole('button', { name: 'Remove the date' }).click();
  await page.goto('/#/units'); await expect(row).toContainText(`${cerebellum.length} mastered`); await page.goto('/#/'); await expect(page.locator('.now')).toContainText('25 minutes today'); await expect(page.locator('.target')).toHaveCount(0);
});

test('Progress: calendar with the freeze, achievements, and a brain that fills in', async ({ page }) => {
  const monday = [7, 8, 9, 10, 11, 12, 13].map(ago).find((d) => new Date(`${d}T12:00:00`).getDay() === 1)!, d = (n: number) => addDays(monday, n), lobes = basics.filter((p) => p.unit === 'lobes-gyri');
  await from(page, { answers: [...[0, 1, 3].map((n) => answer(d(n), 'fornix', 'learn', true, 11 * 60_000)), ...lobes.flatMap((p) => [answer(d(0), p.id), answer(d(1), p.id)])] });
  const green = () => page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>('.fill canvas')!, x = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < x.length; i += 4) if (x[i + 3]! > 200 && x[i + 1]! > x[i]! * 1.6) n++; return n; }); await expect.poll(green, { timeout: 20_000 }).toBeGreaterThan(8000); await expect(page.locator('.fill')).toContainText(`${lobes.length} mastered`);
  await page.getByRole('link', { name: 'Progress' }).click(); const cal = page.locator('.calendar'); await expect(cal.locator('.done')).toHaveCount(3); await expect(cal.locator('.frozen')).toHaveCount(1); await expect(page.locator('.trophies .got')).toHaveCount(3); await expect(page.locator('.trophies .got').first()).toContainText('First name');
});

test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 780 } });
  test('every new screen fits its width, and the main button is in reach', async ({ page }) => {
    await from(page, { answers: basics.slice(0, 30).map((p) => answer(ago(9), p.id)), values: { target: addDays(today(), 9) } });
    for (const h of ['welcome', 'setup', '', 'units', 'progress', 'settings', 'daily', 'review']) {
      await page.goto(`/#/${h}`); await page.waitForTimeout(500); const wide = await page.evaluate(() => [...document.querySelectorAll('.app *')].filter((e) => !e.closest('.sr, svg, dialog') && e.getBoundingClientRect().width && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)).map((e) => e.className || e.tagName)); expect(wide, h).toEqual([]);
      if (['welcome', 'setup', ''].includes(h)) { const b = (await page.locator('.btn.main').first().boundingBox())!; expect(b.y + b.height, h).toBeLessThanOrEqual(780); }
    }
  });
});
