// node tools/checkpoint-shots.mjs jobs.json outDir : jobs are {name, part} or {name, unit:{...}}. scale 2 for people.
import fs from 'node:fs';
import { open } from './browser.mjs';
const jobs = JSON.parse(fs.readFileSync(process.argv[2])), out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const { pages: [p], errors, close } = await open('tools/parts-view.html', 1, +(process.argv[4] ?? 1));
for (const j of jobs) {
  const info = await p.evaluate(({ j, s }) => { const f = j.part ? window.showPart({ id: j.part, ...j }) : window.showUnit(j.unit); return f; }, { j, s: 1 });
  await p.locator('canvas').screenshot({ path: `${out}/${j.name}.png` }); console.log(j.name, JSON.stringify(info));
}
await close(); if (errors.length) { console.log(errors[0]); process.exitCode = 1; }
