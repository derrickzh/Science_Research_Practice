import cards from '../content/cards/deep-limbic.json' with { type: 'json' };
import type { Card } from '../src/data/types';
import { deep, expect, lit, question, ready, spot, still, test } from './app';
const all = cards as Record<string, Card>, name = (id: string) => deep.find((p) => p.id === id)!.name;
const byRole = (text: string) => Object.keys(all).find((id) => all[id]!.clues?.role.text === text)!, byClue = (text: string) => Object.keys(all).find((id) => Object.values(all[id]!.clues ?? {}).some((c) => c.text === text))!;
const litCount = (page: Parameters<typeof lit>[0]) => page.evaluate(() => [...window.lab.stage.look].filter(([, p]) => p.kind === 'lit').length);

test('Flashcards: a full deck with the keyboard, both sides, saved', async ({ page }) => {
  await page.goto('/#/practice/deep-limbic/cards'); await ready(page);
  for (let i = 1; i <= 10; i++) {
    await expect(page.locator('.track')).toHaveAttribute('aria-label', `Question ${i} of 10`);
    const part = await lit(page); await expect(page.locator('.flash strong')).toHaveText(part.name); await expect(page.locator('.flash')).not.toContainText(all[part.id]!.does);
    await page.keyboard.press('ArrowRight'); expect(await question(page)).toBe(i); // cannot be marked before it is flipped
    await page.keyboard.press('Space'); await expect(page.locator('.flash')).toContainText(all[part.id]!.does); await page.keyboard.press(i === 3 ? 'ArrowLeft' : 'ArrowRight');
  }
  await expect(page.locator('.end h2')).toContainText('9 of 10'); await expect(page.locator('.missed li')).toHaveCount(1);
  await page.goto('/#/unit/deep-limbic'); await expect(page.getByRole('progressbar', { name: 'Flashcards progress' })).toHaveAttribute('aria-valuenow', '9');
});

test('Flashcards: function first hides the place until the flip, with the mouse', async ({ page }) => {
  await page.goto('/#/practice/deep-limbic/cards'); await ready(page); await page.getByRole('button', { name: 'Show the function first' }).click();
  const id = byRole(await page.locator('.flash .fact').innerText()); await expect.poll(() => litCount(page)).toBe(0);
  await page.locator('.flash').click(); await expect(page.locator('.flash strong')).toHaveText(name(id)); await expect.poll(() => litCount(page)).toBeGreaterThan(0); expect((await lit(page)).id).toBe(id);
  await page.getByRole('button', { name: 'Know it' }).click(); await expect(page.locator('.track')).toHaveAttribute('aria-label', /Question 2/);
  await page.reload(); await expect(page.getByRole('button', { name: 'Show the name first' })).toBeVisible();
});

/** Answers the question on screen. Works from the text on the page and the content file. */
async function answer(page: Parameters<typeof lit>[0], how: 'keys' | 'mouse', right = true) {
  const typed = page.getByLabel('Name of the structure');
  if (await typed.count()) { await expect(typed).toBeFocused(); expect(await litCount(page)).toBe(0); await page.keyboard.type(name(byClue(await page.locator('.clue').innerText()))); await page.waitForTimeout(50); return 'write'; }
  const what = await page.locator('.letters.find').count(), want = what ? all[(await lit(page)).id]!.clues!.role.text : name(byClue(await page.locator('.clue').innerText()));
  if (!what) expect(await litCount(page)).toBe(0);
  const options = await page.locator('.option span').allInnerTexts(), at = right ? options.indexOf(want) : options.findIndex((o) => o !== want); expect(options).toContain(want);
  if (how === 'keys') await page.keyboard.press(String(at + 1)); else await page.locator('.option').nth(at).click(); return what ? 'what' : 'which';
}
test('Function quiz: choosing first, then typing, by keyboard and mouse', async ({ page }) => {
  test.setTimeout(90_000); const seen = new Set<string>();
  for (let round = 0; round < 4; round++) {
    await page.goto('/#/unit/deep-limbic'); await expect(page.locator('.unit')).toBeVisible(); await page.goto('/#/practice/deep-limbic/quiz'); await ready(page); const total = Number((await page.locator('.track').getAttribute('aria-label'))!.split(' of ')[1]);
    for (let i = 1; i <= total; i++) {
      await expect(page.locator('.track')).toHaveAttribute('aria-label', `Question ${i} of ${total}`);
      if (round === 0 && i === 2) { await answer(page, 'keys', false); await expect(page.locator('.option.yes')).toHaveCount(1); await expect(page.locator('.option.no')).toHaveCount(1); expect(await litCount(page)).toBeGreaterThan(0); await page.keyboard.press('Enter'); continue; }
      seen.add(await answer(page, round % 2 ? 'mouse' : 'keys')); if (i < total && (await question(page)) === i) await page.keyboard.press('Enter');
    }
    if (!(await page.locator('.end').count())) await page.keyboard.press('Enter');
    await expect(page.locator('.end h2')).toContainText(round === 0 ? '9 of 10' : `${total} of ${total}`);
  }
  expect(seen).toEqual(new Set(['what', 'which', 'write']));
});

for (const how of ['mouse', 'keys'] as const) test(`Match: a full board by ${how}, with one wrong pair`, async ({ page }) => {
  await page.goto('/#/practice/deep-limbic/match'); await ready(page);
  const names = await page.locator('[aria-label=Names] .tile').allInnerTexts(), press = async (list: string, text: string) => { const t = page.locator(`[aria-label=${list}] .tile`).filter({ has: page.getByText(text, { exact: true }) }); if (how === 'mouse') await t.click(); else { await t.focus(); await page.keyboard.press('Enter'); } };
  expect(names).toHaveLength(6); const role = (n: string) => all[deep.find((p) => p.name === n)!.id]!.clues!.role.text;
  await press('Names', names[0]!); expect((await lit(page)).name).toBe(names[0]); await press('Functions', role(names[1]!)); await expect(page.getByRole('status')).toContainText('Not a pair');
  for (const n of names) { await press('Names', n); await press('Functions', role(n)); }
  await expect(page.locator('.end h2')).toContainText('4 of 6'); await expect(page.locator('.end')).toContainText('Best time, 6 pairs');
});

for (const how of ['keys', 'mouse'] as const) test(`Put it together: a full round by ${how}, name first, then function`, async ({ page }) => {
  await page.goto('/#/practice/deep-limbic/both'); await ready(page); const box = page.getByLabel('Name of the lit structure');
  for (let i = 1; i <= 10; i++) {
    await expect(page.locator('.track')).toHaveAttribute('aria-label', `Question ${i} of 10`); await expect(box).toBeFocused(); const p = await lit(page), role = all[p.id]!.clues!.role.text, said = await page.locator('main').innerText();
    expect(said.replace(/[\s\S]*What is the lit/, '')).not.toContain(p.name); expect(said).not.toContain(role); await expect(page.locator('.option')).toHaveCount(0);
    if (i === 2) { await page.keyboard.press('Tab'); await expect(page.locator('.answer .letters')).toContainText(p.name); await page.keyboard.press('Enter'); }
    else { await page.keyboard.type(p.name); await page.waitForTimeout(50); if (await box.count()) await page.keyboard.press('Enter'); }
    await expect(page.locator('.option')).toHaveCount(4); expect((await lit(page)).id).toBe(p.id); const options = await page.locator('.option span').allInnerTexts(), at = i === 3 ? options.findIndex((o) => o !== role) : options.indexOf(role); expect(options).toContain(role);
    if (how === 'keys') await page.keyboard.press(String(at + 1)); else await page.locator('.option').nth(at).click();
    if (i === 3) { await expect(page.locator('.option.yes')).toHaveText(role); if (how === 'keys') await page.keyboard.press('Enter'); else await page.getByRole('button', { name: 'Next' }).click(); }
  }
  await expect(page.locator('.end h2')).toContainText('8 of 10 named and explained first time'); await expect(page.locator('.missed li')).toHaveCount(2);
  await page.goto('/#/unit/deep-limbic'); await expect(page.getByRole('progressbar', { name: 'Put it together progress' })).toHaveAttribute('aria-valuenow', '8');
});

for (const how of ['keys', 'mouse', 'touch'] as const) test.describe(how, () => {
  if (how === 'touch') test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 780 } });
  test(`Track it down: a full round by ${how}, from function to place to name`, async ({ page }) => {
    test.setTimeout(120_000); await page.goto('/#/practice/deep-limbic/trace'); await ready(page); const box = page.getByLabel('Name of the lit structure'), press = (at: { x: number; y: number }) => (how === 'touch' ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y));
    for (let i = 1; i <= 10; i++) {
      await expect(page.locator('.track')).toHaveAttribute('aria-label', `Question ${i} of 10`); await expect(box).toHaveCount(0); expect(await litCount(page)).toBe(0);
      const clue = await page.locator('.clue').innerText(), p = deep.find((q) => q.id === byClue(clue))!; expect(await page.locator('.answer').innerText()).not.toContain(p.name); await still(page);
      if (i === 2) { if (how === 'keys') await page.keyboard.press('Tab'); else await page.getByRole('button', { name: 'Show me' }).click(); }
      else if (i === 3) { const fits = Object.values(all[p.id]!.clues!).flatMap((c) => c.fits), others = deep.filter((q) => q.meshes.length < 3 && !fits.includes(q.id) && !q.meshes.some((m) => p.meshes.includes(m))); let at = null; for (const q of others) { at = await spot(page, q); if (at) break; } await press(at!); await expect(page.getByRole('status')).toContainText('You clicked the'); await expect(page.getByRole('status')).not.toContainText(p.name); }
      else if (how === 'keys') { for (let k = 0; k < 60; k++) { await page.keyboard.press('ArrowRight'); const on = await page.evaluate(() => new Promise<string[]>((r) => setTimeout(() => r([...window.lab.stage.look].filter(([, q]) => q.kind === 'miss').map(([id]) => id)), 30))); if (on.length && on.every((m) => p.meshes.includes(m))) break; } await page.keyboard.press('Enter'); }
      else { const at = await spot(page, p); expect(at, p.name).not.toBeNull(); await press(at!); }
      await expect(box).toBeFocused(); expect(await litCount(page)).toBeGreaterThan(0); await expect(page.locator('.clue')).toHaveText(clue); await page.waitForTimeout(how === 'touch' ? 400 : 0); await expect(box).toBeFocused(); // a tap must not take the cursor out again
      if (i === 4) { await page.keyboard.press('Tab'); await expect(page.locator('.answer .letters')).toContainText(p.name); await page.keyboard.press('Enter'); } else { await page.keyboard.type(p.name); await page.waitForTimeout(60); if ((await box.count()) && (await question(page)) === i) await page.keyboard.press('Enter'); }
    }
    await expect(page.locator('.end h2')).toContainText('7 of 10 found and named first time'); await expect(page.locator('.missed li')).toHaveCount(3);
    await page.goto('/#/unit/deep-limbic'); await expect(page.getByRole('progressbar', { name: 'Track it down progress' })).toHaveAttribute('aria-valuenow', '7');
  });
});

for (const [what, size] of [['laptop', { width: 1280, height: 800 }], ['phone', { width: 390, height: 780 }]] as const) test(`function steps fit on a ${what}`, async ({ page }) => {
  await page.setViewportSize(size); const cut = () => page.evaluate(() => [...document.querySelectorAll('.tile, .option, .flash')].filter((e) => { const r = e.getBoundingClientRect(); return e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1; }).map((e) => e.textContent));
  await page.goto('/#/practice/deep-limbic/match'); await ready(page); expect(await cut(), 'match').toEqual([]); expect((await page.locator('.view').boundingBox())!.height).toBeGreaterThan(130);
  await page.goto('/#/practice/deep-limbic/quiz'); await expect(page.locator('.option')).toHaveCount(4); expect(await cut(), 'quiz').toEqual([]); expect((await page.locator('.view').boundingBox())!.height).toBeGreaterThan(130);
  await page.goto('/#/practice/deep-limbic/both'); await ready(page); expect((await page.locator('.view').boundingBox())!.height).toBeGreaterThan(size.height * 0.4); await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await expect(page.locator('.option')).toHaveCount(4); expect(await cut(), 'both').toEqual([]); expect((await page.locator('.view').boundingBox())!.height).toBeGreaterThan(130);
  await page.goto('/#/practice/deep-limbic/cards');
  for (let i = 1; i <= 10; i++) { // every back must fit without being cut off
    await page.locator('.flash').click(); await expect(page.locator('.flash.back')).toBeVisible(); await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    expect(await cut(), 'cards').toEqual([]); expect((await page.locator('.view').boundingBox())!.height).toBeGreaterThan(130); await page.keyboard.press('ArrowRight');
  }
});
