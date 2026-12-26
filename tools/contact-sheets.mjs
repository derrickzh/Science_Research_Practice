// node tools/contact-sheets.mjs outDir : every part as practice mode frames it, for a look by eye.
import fs from 'node:fs'; import { open } from './browser.mjs';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true }); const N = 5;
const { pages, errors, close } = await open('tools/parts-view.html', 3);
const ids = await pages[0].evaluate(() => window.partIds), size = Math.ceil(ids.length / N), todo = Array.from({ length: N }, (_, i) => i);
await Promise.all(pages.map(async (p) => { for (let i; (i = todo.shift()) !== undefined;) { const d = await p.evaluate((l) => window.sheet(l), ids.slice(i * size, (i + 1) * size)); fs.writeFileSync(`${out}/sheet${i + 1}.png`, Buffer.from(d.split(',')[1], 'base64')); } }));
await close(); console.log(errors.length ? errors : 'ok');
