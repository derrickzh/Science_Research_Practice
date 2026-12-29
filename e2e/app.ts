import { expect, test as base, type Page } from '@playwright/test';
import fs from 'node:fs';
import type { Atlas, Part } from '../src/data/types';
import type { Stage } from '../src/scene/stage';
import type * as Looks from '../src/scene/looks';

export const atlas: Atlas = JSON.parse(fs.readFileSync('public/assets/parts.json', 'utf8'));
export const deep = atlas.parts.filter((p) => p.unit === 'deep-limbic'), unit = atlas.units.find((u) => u.id === 'deep-limbic')!;
export interface Lab { stage: Stage; mainView: typeof Looks.mainView; practiceLook: typeof Looks.practiceLook; findLook: typeof Looks.findLook; findView: typeof Looks.findView; frameOf: typeof Looks.frameOf }
declare global { interface Window { lab: Lab } }

/** Every test fails if the page logs an error. */
export const test = base.extend<{ page: Page }>({
  page: async ({ page }, use) => {
    const errors: string[] = []; page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(e.message));
    await use(page); expect(errors, 'console errors').toEqual([]);
  },
});
export { expect };
/** The models a unit needs are in. */
export const ready = async (page: Page, id = 'deep-limbic') => { const { solid } = atlas.units.find((u) => u.id === id)!; await page.waitForFunction((ids) => ids.every((m) => window.lab?.stage.has(m)), solid); };
/** The structure that is lit right now, worked out from the 3D scene and not from the page text. */
export async function lit(page: Page, id = 'deep-limbic'): Promise<Part> {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r))))); // the model is painted just after the page changes
  const ids = await page.evaluate(() => [...window.lab.stage.look].filter(([, p]) => p.kind === 'lit').map(([id]) => id));
  const p = atlas.parts.filter((q) => q.unit === id).find((q) => { const m = q.meshes.filter((id) => !q.camera.hide?.includes(id)); return m.length === ids.length && m.every((id) => ids.includes(id)); });
  if (!p) throw new Error(`no part for ${ids}`); return p;
}
export const question = (page: Page) => page.locator('.track').getAttribute('aria-label').then((t) => Number(/Question (\d+) of (\d+)/.exec(t!)![1]));
/** A point on the canvas where a click lands on this part. */
export const spot = (page: Page, part: Part) => page.evaluate((meshes) => {
  const r = document.querySelector('.view canvas')!.getBoundingClientRect();
  for (const step of [16, 5]) for (let y = r.top + step; y < r.bottom; y += step) for (let x = r.left + step; x < r.right; x += step) { const id = window.lab.stage.pick(x, y); if (id && document.elementFromPoint(x, y)?.tagName === 'CANVAS' && meshes.includes(id) && window.lab.stage.pick(x + 1, y + 1) === id) return { x, y }; }
  for (let y = r.top + 2; y < r.bottom; y += 3) for (let x = r.left + 2; x < r.right; x += 3) if (meshes.includes(window.lab.stage.pick(x, y) ?? '') && document.elementFromPoint(x, y)?.tagName === 'CANVAS') return { x, y }; // a thin nerve
  return null;
}, part.meshes);
/** Waits until the camera has come to rest: no new frames for a quarter of a second. */
export const still = (page: Page) => page.evaluate(async () => { const { stage } = window.lab; for (let last = -1, quiet = 0; quiet < 5; ) { await new Promise((r) => setTimeout(r, 50)); quiet = stage.frames === last ? quiet + 1 : 0; last = stage.frames; } });
