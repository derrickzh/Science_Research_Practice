// Reading a name and a function straight off the model: pointing shows them, a click or a tap keeps them.
import type { Page } from '@playwright/test';
import body from '../content/body.json' with { type: 'json' };
import cards from '../content/cards/deep-limbic.json' with { type: 'json' };
import { atlas, deep, expect, lit, ready, spot, still, test } from './app';
const does = (id: string) => (cards as Record<string, { does: string }>)[id]!.does, get = (id: string) => deep.find((p) => p.id === id)!, tip = (page: Page) => page.locator('.tip'), pin = (page: Page) => page.locator('.pin');
const [one, two] = [get('putamen'), get('amygdaloid-body')];
const inside = async (page: Page, sel: string) => { const b = (await page.locator(sel).boundingBox())!, v = page.viewportSize()!; expect(b.x).toBeGreaterThanOrEqual(0); expect(b.y).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(v.width); expect(b.y + b.height).toBeLessThanOrEqual(v.height); };
const piece = (page: Page, mesh: string) => page.evaluate((mesh) => { const r = document.querySelector('.view canvas')!.getBoundingClientRect(); for (let y = r.top + 2; y < r.bottom; y += 3) for (let x = r.left + 2; x < r.right; x += 3) if (window.lab.stage.pick(x, y) === mesh && document.elementFromPoint(x, y)?.tagName === 'CANVAS') return { x, y }; throw new Error(mesh); }, mesh);
const home = async (page: Page) => { await page.goto('/#/units'); await page.waitForFunction(() => window.lab?.stage.has('body/cerebellum')); await still(page); };
const nothing = (page: Page) => page.evaluate(() => { const r = document.querySelector('.view canvas')!.getBoundingClientRect(); for (let x = r.left + 20; x < r.right; x += 10) for (let y = r.bottom - 130; y > r.top; y -= 10) if (!window.lab.stage.pickNear(x, y, 20) && document.elementFromPoint(x, y)?.tagName === 'CANVAS') return { x, y }; throw new Error('no empty place'); });

test.describe('mouse', () => {
  test('a unit: pointing shows name and function, a click keeps them', async ({ page }) => {
    await page.goto('/#/unit/deep-limbic'); await ready(page); await still(page); const a = (await spot(page, one))!, b = (await spot(page, two))!;
    await page.mouse.move(a.x, a.y); await expect(tip(page)).toContainText(one.name); await expect(tip(page)).toContainText(does(one.id)); await inside(page, '.tip'); await expect(pin(page)).toHaveCount(0);
    await page.mouse.click(a.x, a.y); await expect(pin(page)).toContainText(one.name); await expect(pin(page)).toContainText(does(one.id)); await expect(tip(page)).toHaveCount(0); expect((await lit(page)).id).toBe(one.id); await inside(page, '.pin');
    await page.mouse.move(b.x, b.y); await expect(tip(page)).toContainText(two.name); await expect(pin(page)).toContainText(one.name); // another one can be read while the first stays
    await page.mouse.click(b.x, b.y); await expect(pin(page)).toContainText(two.name); await page.getByRole('button', { name: 'See the full card' }).click(); await expect(page.locator('.card h2')).toHaveText(two.name); await page.goBack();
    await ready(page); await still(page); const c = (await spot(page, one))!; await page.mouse.click(c.x, c.y); await page.keyboard.press('Escape'); await expect(pin(page)).toHaveCount(0);
  });
  test('Explore and the front page do the same', async ({ page }) => {
    await page.goto('/#/explore/deep-limbic'); await ready(page); await still(page); const a = (await spot(page, one))!;
    await page.mouse.move(a.x, a.y); await expect(tip(page)).toContainText(does(one.id)); await page.mouse.click(a.x, a.y); await expect(page.locator('.card h2')).toHaveText(one.name); await page.mouse.move(5, 5); await expect(tip(page)).toHaveCount(0); await expect(page.locator('.card h2')).toHaveText(one.name);
    await home(page); const c = await piece(page, 'body/cerebellum'); await page.mouse.move(c.x, c.y); await expect(tip(page)).toContainText(body.cerebellum.does);
    await page.mouse.click(c.x, c.y); await page.mouse.move(5, 5); await expect(pin(page)).toContainText(body.cerebellum.does); await page.getByRole('button', { name: 'Open the unit' }).click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cerebellum');
  });
  test('a question gives nothing away', async ({ page }) => {
    for (const step of ['recall', 'find', 'learn']) { await page.goto(`/#/practice/deep-limbic/${step}`); await ready(page); await still(page); const a = (await spot(page, step === 'find' ? one : await lit(page))) ?? { x: 640, y: 300 }; await page.mouse.move(a.x, a.y); await page.waitForTimeout(200); await expect(tip(page)).toHaveCount(0); expect(await page.locator('.view canvas').getAttribute('title') ?? '').toBe(''); }
  });
});

test.describe('finger', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 780 } });
  test('a tap keeps a part open, a tap beside it or a drag changes nothing', async ({ page }) => {
    await page.goto('/#/unit/deep-limbic'); await ready(page); await still(page); await expect(page.getByText('Tap a part')).toBeVisible(); const a = (await spot(page, one))!;
    await page.touchscreen.tap(a.x, a.y); await expect(pin(page)).toContainText(one.name); await expect(pin(page)).toContainText(does(one.id)); await page.waitForTimeout(700); await expect(pin(page)).toBeVisible(); expect((await lit(page)).id).toBe(one.id); await inside(page, '.pin'); await expect(tip(page)).toHaveCount(0);
    const no = await nothing(page); await page.touchscreen.tap(no.x, no.y); await page.waitForTimeout(300); await expect(pin(page)).toContainText(one.name);
    await page.getByRole('button', { name: 'Close' }).click(); await expect(pin(page)).toHaveCount(0);
    await page.goto('/#/explore/deep-limbic'); await ready(page); await still(page); const b = (await spot(page, one))!; await page.touchscreen.tap(b.x, b.y); await expect(page.locator('.card h2')).toHaveText(one.name); await expect(page.locator('.card')).toContainText(does(one.id));
    await still(page); const off = await nothing(page); await page.touchscreen.tap(off.x, off.y); await page.waitForTimeout(300); await expect(page.locator('.card h2')).toHaveText(one.name);
  });
  test('the front page: a tap stays and leads to the unit', async ({ page }) => {
    await home(page); const a = await piece(page, 'body/cortex.l'); await page.touchscreen.tap(a.x, a.y); await expect(pin(page)).toContainText(body['lobes-gyri'].does); await page.waitForTimeout(700); await inside(page, '.pin');
    await page.getByRole('button', { name: 'Open the unit' }).click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lobes and gyri');
  });
  test('a thin nerve can be tapped, and two fingers select nothing', async ({ page }) => {
    await page.goto('/#/unit/brachial-plexus'); await ready(page, 'brachial-plexus'); await still(page);
    const at = await page.evaluate(() => { const { stage } = window.lab, r = document.querySelector('.view canvas')!.getBoundingClientRect(); for (let y = r.top + 20; y < r.bottom; y += 3) for (let x = r.left + 20; x < r.right - 70; x += 3) if (!stage.pick(x, y) && [-5, 5].some((d) => stage.pick(x + d, y))) return { x, y }; throw new Error('no near miss'); });
    const cdp = await page.context().newCDPSession(page), send = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await send('touchStart', [{ ...at, id: 1 }]); await send('touchStart', [{ ...at, id: 1 }, { x: at.x + 40, y: at.y + 30, id: 2 }]); await send('touchEnd', [{ ...at, id: 1 }]); await send('touchEnd', []); await page.waitForTimeout(300); await expect(pin(page)).toHaveCount(0);
    await page.waitForTimeout(400); await page.touchscreen.tap(at.x, at.y); await expect(pin(page)).toBeVisible(); expect(atlas.parts.map((p) => p.name)).toContain(await pin(page).locator('h2').innerText());
  });
});
