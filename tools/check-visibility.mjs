// Renders every part from its stored camera and counts the pixels of it that really show.
import fs from 'node:fs';
import { open } from './browser.mjs';
const MIN_PX = 150, MIN_SHARE = 0.35; // of a 480 x 320 frame, and of the part's own unobstructed outline
const { pages, errors, close } = await open('tools/parts-view.html', 3);
const ids = await pages[0].evaluate(() => window.partIds);
const rows = (await Promise.all(pages.map((p, i) => p.evaluate((l) => window.measureAll(l), ids.filter((_, k) => k % pages.length === i))))).flat();
await close();
const bad = rows.filter((r) => r.seen < MIN_PX || r.seen / r.alone < MIN_SHARE).sort((a, b) => a.seen - b.seen);
fs.writeFileSync('docs/visibility.json', JSON.stringify(rows.sort((a, b) => a.id < b.id ? -1 : 1)));
console.log(`${rows.length} parts, ${bad.length} fail (need ${MIN_PX}+ px and ${MIN_SHARE * 100}% of outline)`);
bad.forEach((r) => console.log(`  ${r.id}: ${r.seen} px, ${Math.round((100 * r.seen) / r.alone)}%`));
if (errors.length) console.log('console errors:', [...new Set(errors)]);
process.exitCode = bad.length || errors.length ? 1 : 0;
