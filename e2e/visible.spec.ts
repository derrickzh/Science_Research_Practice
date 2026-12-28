// Draws every part in the real app, as practice shows it, and counts the pixels that can be seen.
import fs from 'node:fs';
import { atlas, expect, ready, test } from './app';
for (const [size, width, height] of [['laptop', 1280, 800], ['phone', 390, 780]] as const) for (const unit of atlas.units) test(`every part of ${unit.id} shows on a ${size}`, async ({ page }) => {
  test.setTimeout(240_000); const parts = atlas.parts.filter((p) => p.unit === unit.id);
  await page.setViewportSize({ width, height }); await page.goto(`/#/practice/${unit.id}/recall`); await ready(page, unit.id); await page.waitForTimeout(500);
  const rows = await page.evaluate(({ parts, unit }) => { const { stage, ...m } = window.lab, frame = m.frameOf(parts); return parts.map((p) => {
    stage.paint(m.practiceLook(p, unit)); stage.view(m.partView(p.camera), false); const a = stage.measure(p.meshes.filter((x) => !p.camera.hide?.includes(x)));
    stage.paint(m.findLook(p, unit)); stage.view(m.findView(p, frame), false); const b = stage.measure(p.meshes.filter((x) => !p.camera.hide?.includes(x)));
    return { id: p.id, seen: a.seen, share: a.seen / Math.max(1, a.alone), find: b.seen, findShare: b.seen / Math.max(1, b.alone) }; }); }, { parts, unit });
  fs.mkdirSync('docs/visibility', { recursive: true }); fs.writeFileSync(`docs/visibility/${unit.id}-${size}.json`, `[\n${rows.map((r) => `  ${JSON.stringify({ ...r, share: +r.share.toFixed(2), findShare: +r.findShare.toFixed(2) })}`).join(',\n')}\n]\n`);
  const cut = unit.view === 'cross-section'; // a tract in a cut cord is a flat patch: most of it is inside the block, so its pixels count and not its share
  const least = size === 'phone' ? 300 : 400, bad = rows.filter((r) => r.seen < least || (!cut && r.share < 0.35) || r.find < 120).map((r) => `${r.id}: ${r.seen} px (${Math.round(r.share * 100)}%), find ${r.find} px`);
  expect(bad).toEqual([]);
});
