import { expect, lit, question, ready, spot, still, test, deep } from './app';

test('Type it: a full round with the keyboard only, saved after a reload', async ({ page }) => {
  await page.goto('/'); await ready(page);
  await page.getByRole('button', { name: 'Start Type it' }).focus(); await page.keyboard.press('Enter');
  for (let i = 1; i <= 10; i++) {
    await expect(page.locator('.track')).toHaveAttribute('aria-label', `Question ${i} of 10`);
    const part = await lit(page); await expect(page.getByLabel(`Type ${part.name}`)).toBeFocused(); await page.keyboard.type(part.name);
  }
  await expect(page.getByRole('heading', { name: '10 of 10 typed without slips' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Go to Find it' })).toBeFocused();
  await page.goto('/'); await page.reload(); await expect(page.getByRole('progressbar', { name: 'Type it progress' })).toHaveAttribute('aria-valuenow', '10');
});

test('Type it: a wrong key does not count as progress, and a common name works too', async ({ page }) => {
  await page.goto('/#/practice/type/amygdaloid-body'); await ready(page);
  await page.keyboard.type('zam'); await expect(page.locator('.letters .typed')).toHaveText(['A', 'm']);
  await page.keyboard.type('ygdala'); await expect(page.locator('.track')).toHaveAttribute('aria-label', /Question 2/);
  await expect(page.getByRole('status')).toContainText('Amygdaloid body');
});

test('Test it: a full round with the keyboard, with a hint, a shown answer, a wrong name and a typo, then retry misses', async ({ page }) => {
  await page.goto('/#/practice/test'); await ready(page);
  const missed: string[] = [];
  for (let i = 1; i <= 10; i++) {
    await expect(page.locator('.track')).toHaveAttribute('aria-label', `Question ${i} of 10`);
    const part = await lit(page), status = page.getByRole('status'); await expect(page.getByLabel('Name of the lit structure')).toBeFocused();
    if (i === 1) { await page.keyboard.press('?'); await expect(page.locator('.blanks .typed')).toHaveCount(part.name.includes(' ') ? 2 + part.name.split(' ').length - 1 : 2); missed.push(part.name); }
    if (i === 2) { await page.keyboard.press('Tab'); await expect(page.locator('.blanks')).toHaveAttribute('aria-label', part.name); await page.keyboard.press('Enter'); missed.push(part.name); continue; }
    if (i === 3) { const other = deep.find((p) => p.name === (part.name === 'Putamen' ? 'Thalamus' : 'Putamen'))!; await page.keyboard.type(other.name); await page.keyboard.press('Enter'); await expect(status).toContainText(`not the ${other.name.toLowerCase()}`); missed.push(part.name); }
    if (i === 4) { await page.keyboard.type(part.name.slice(0, 4) + part.name.slice(5)); await page.keyboard.press('Enter'); await expect(status).toContainText(part.name); continue; }
    await page.keyboard.type(part.name); if (i < 10 && (await question(page)) === i) await page.keyboard.press('Enter');
  }
  await expect(page.locator('.end h2')).toContainText('7 of 10'); await expect(page.locator('.missed li')).toHaveText(missed);
  await page.keyboard.press('Enter'); await expect(page.locator('.missed li')).toHaveCount(3); // an Enter out of habit does not skip the result
  await page.waitForTimeout(1000); await page.keyboard.press('Enter'); await expect(page.locator('.track')).toHaveAttribute('aria-label', 'Question 1 of 3');
  await page.goto('/'); await expect(page.getByRole('progressbar', { name: 'Test it progress' })).toHaveAttribute('aria-valuenow', '7');
});

test('Find it: a full round with the mouse, one wrong click', async ({ page }) => {
  await page.goto('/#/practice/find'); await ready(page);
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
  await page.goto('/#/practice/find'); await ready(page);
  for (let i = 1; i <= 10; i++) {
    await expect(page.locator('.track')).toHaveAttribute('aria-label', `Question ${i} of 10`);
    const name = await page.locator('.letters.find').innerText(), part = deep.find((p) => p.name === name)!;
    for (let k = 0; ; k++) { expect(k, `${name} can be reached with the arrow keys`).toBeLessThan(40); await page.keyboard.press('ArrowRight'); const on = await page.evaluate(() => [...window.lab.stage.look].filter(([, p]) => p.kind === 'miss').map(([id]) => id)); if (on.length && on.every((m) => part.meshes.includes(m))) break; }
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('.end h2')).toContainText('10 of 10');
});
