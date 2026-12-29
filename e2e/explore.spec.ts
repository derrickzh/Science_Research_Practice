import { expect, lit, ready, spot, still, test, deep } from './app';
const part = (id: string) => deep.find((p) => p.id === id)!;

test('search with /, card, tools and layers', async ({ page }) => {
  await page.goto('/#/explore/deep-limbic'); await ready(page);
  await page.keyboard.press('/'); await page.keyboard.type('amygdala'); await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Amygdaloid body' })).toBeVisible(); expect((await lit(page)).id).toBe('amygdaloid-body');
  await expect(page.getByLabel('Where this is')).toContainText('Basal forebrain');
  const kinds = () => page.evaluate(() => { const n: Record<string, number> = {}; for (const [, p] of window.lab.stage.look) n[p.kind] = (n[p.kind] ?? 0) + 1; return n; });
  await page.keyboard.press('i'); await expect.poll(kinds).toEqual({ lit: 2, ghost: 2 }); await page.keyboard.press('i');
  await page.keyboard.press('h'); await expect.poll(async () => (await kinds()).lit).toBeUndefined(); await page.getByRole('button', { name: 'Show all' }).click();
  await page.keyboard.press('l'); await expect(page.locator('.labels span').first()).toBeAttached();
  await page.getByRole('button', { name: 'Layers' }).click(); await page.getByRole('radiogroup', { name: 'Ventricles and meninges' }).getByText('Faint').click();
  await expect.poll(() => page.evaluate(() => window.lab.stage.has('falx-cerebri'))).toBe(true);
});

test('click selects without moving the camera, double-click goes closer, drag turns the model', async ({ page }) => {
  await page.goto('/#/explore/deep-limbic'); await ready(page); await still(page);
  const eye = () => page.evaluate(() => window.lab.stage.controls.getPosition(null as never).toArray().map((v) => Math.round(v * 10))), before = await eye();
  const at = (await spot(page, part('putamen')))!; await page.mouse.click(at.x, at.y); await expect(page.locator('.card h2')).toHaveText('Putamen'); expect(await eye()).toEqual(before);
  await page.mouse.dblclick(at.x, at.y); await expect.poll(eye).not.toEqual(before); await still(page); const after = await eye();
  await page.mouse.move(500, 400); await page.mouse.down(); await page.mouse.move(600, 420, { steps: 4 }); await page.mouse.up(); expect(await eye()).not.toEqual(after);
  await page.getByRole('button', { name: 'Practice this' }).click(); await expect(page.getByLabel('Name of the lit structure')).toBeFocused(); await ready(page);
  for (let i = 0; i < 2; i++) { expect((await lit(page)).id).not.toBe('putamen'); await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); } expect((await lit(page)).id).toBe('putamen'); // its card was just open, so two others come first
});

test('the card shows its sources, and no unverified tag when it is verified', async ({ page }) => {
  await page.goto('/#/explore/deep-limbic/anterior-commissure'); await expect(page.locator('.card h2')).toHaveText('Anterior commissure'); await expect(page.locator('.source a')).toHaveCount(3); await expect(page.locator('.unverified')).toHaveCount(0);
});

test('look, level and sound are remembered', async ({ page }) => {
  await page.goto('/#/unit/deep-limbic'); await page.getByText('Detailed').click(); await page.getByRole('button', { name: 'Turn sound off' }).click(); await page.getByRole('button', { name: /Use the/ }).click(); const look = await page.locator('html').getAttribute('data-look');
  await page.reload(); await expect(page.getByRole('radio', { name: /Detailed/ })).toBeChecked(); await expect(page.getByRole('button', { name: 'Turn sound on' })).toBeVisible(); await expect(page.locator('html')).toHaveAttribute('data-look', look!);
});
