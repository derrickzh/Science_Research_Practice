import type { Page } from '@playwright/test';
import { atlas, expect, lit, ready, spot, still, test, deep } from './app';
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

/** Edges of what is drawn, as a share of the picture: 0 is left or top, 1 is right or bottom. Zoom buttons and panels are not part of it. */
const edges = (page: Page, ids?: string[]) => page.evaluate((ids) => { const { stage } = window.lab, c = document.querySelector('.view canvas')!, e = { l: 1, r: 0, t: 1, b: 0 }, all = ids ?? [...stage.look].filter(([, p]) => p.kind !== 'ghost').map(([id]) => id), inner = (stage as unknown as { entries: Map<string, { mesh: { geometry: { getAttribute(n: string): { count: number } } }; center: { clone(): { fromBufferAttribute(a: unknown, i: number): Parameters<typeof stage.screen>[0] } } }> }).entries;
  for (const id of all) { const m = inner.get(id)!, pos = m.mesh.geometry.getAttribute('position'); for (let i = 0; i < pos.count; i += 40) { const { x, y } = stage.screen(m.center.clone().fromBufferAttribute(pos, i)), h = x / c.clientWidth, v = y / c.clientHeight; e.l = Math.min(e.l, h); e.r = Math.max(e.r, h); e.t = Math.min(e.t, v); e.b = Math.max(e.b, v); } } return e; }, ids);

for (const [size, width, height] of [['laptop', 1280, 800], ['phone', 390, 780]] as const) test(`models start whole and in the middle on a ${size}`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  for (const [route, unit] of [['unit/deep-limbic', 'deep-limbic'], ['unit/lobes-gyri', 'lobes-gyri'], ['unit/brachial-plexus', 'brachial-plexus'], ['practice/lobes-gyri/recall', 'lobes-gyri'], ['practice/cerebellum/find', 'cerebellum']] as const) {
    await page.goto(`/#/${route}`); await ready(page, unit); await still(page);
    if (route.endsWith('recall')) await page.evaluate((p) => { const { stage, mainView } = window.lab; stage.view(mainView(p), false); }, atlas.parts.find((p) => p.id === 'superior-temporal-gyrus')!); // rounds are random, and small parts are shown closer
    const e = await edges(page);
    expect(Math.abs((e.l + e.r) / 2 - 0.5), route).toBeLessThan(0.03); expect(Math.abs((e.t + e.b) / 2 - 0.5), route).toBeLessThan(0.03); expect(Math.min(e.l, e.t, 1 - e.r, 1 - e.b), route).toBeGreaterThan(0); expect(Math.max(e.r - e.l, e.b - e.t), route).toBeGreaterThan(0.75);
  }
});
test('zoom buttons: closer keeps the lit part in view, back and center undo it, and the answer box keeps the cursor', async ({ page }) => {
  await page.goto('/#/practice/deep-limbic/recall/amygdaloid-body'); await ready(page); await still(page); const p = await lit(page), size = async () => { const e = await edges(page, p.meshes); return e.b - e.t; }, start = await size(), box = page.getByLabel('Name of the lit structure');
  await page.keyboard.type('zz'); for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Zoom in' }).click(); await still(page); const near = await size(); expect(near).toBeGreaterThan(start * 1.3); await expect(box).toBeFocused(); await expect(box).toHaveValue('zz'); expect(await spot(page, p)).not.toBeNull();
  await page.getByRole('button', { name: 'Zoom out' }).click(); await still(page); expect(await size()).toBeLessThan(near * 0.9); await page.getByRole('button', { name: 'Center the model' }).click(); await still(page); expect(Math.abs((await size()) - start)).toBeLessThan(0.01);
});
