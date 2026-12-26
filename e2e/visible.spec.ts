// Draws every part in the real app, as practice shows it, and counts the pixels that can be seen.
import fs from 'node:fs';
import { deep, expect, ready, test, unit } from './app';
for (const [size, width, height] of [['laptop', 1280, 800], ['phone', 390, 780]] as const) test(`every part shows on a ${size}`, async ({ page }) => {
  await page.setViewportSize({ width, height }); await page.goto('/#/practice/test'); await ready(page); await page.waitForTimeout(500);
  const rows = await page.evaluate(({ parts, unit }) => { const { stage, ...m } = window.lab; return parts.map((p) => {
    stage.paint(m.practiceLook(p, unit)); stage.view(m.partView(p.camera), false); const a = stage.measure(p.meshes.filter((x) => !p.camera.hide?.includes(x)));
    stage.paint(m.findLook(p, unit)); stage.view(m.findView(p), false); const b = stage.measure(p.meshes.filter((x) => !p.camera.hide?.includes(x)));
    return { id: p.id, seen: a.seen, share: a.seen / Math.max(1, a.alone), find: b.seen, findShare: b.seen / Math.max(1, b.alone) }; }); }, { parts: deep, unit });
  fs.mkdirSync('docs/visibility', { recursive: true }); fs.writeFileSync(`docs/visibility/deep-limbic-${size}.json`, `[\n${rows.map((r) => `  ${JSON.stringify({ ...r, share: +r.share.toFixed(2), findShare: +r.findShare.toFixed(2) })}`).join(',\n')}\n]\n`);
  const bad = rows.filter((r) => r.seen < 400 || r.share < 0.35 || r.find < 120).map((r) => `${r.id}: ${r.seen} px (${Math.round(r.share * 100)}%), find ${r.find} px`);
  expect(bad).toEqual([]);
});
