import { describe, expect, it } from 'vitest';
import { CARDS } from '../src/data/atlas';
import { groupsOf, legend, partOfMesh } from '../src/scene/looks';
import { atlas } from './helpers';

// Everyday words that names are built from. A clue may use these, but never a word that belongs to the name alone.
const COMMON = new Set('amygdala and anterior area body branch branches bundle chest common communicating complex cord cords deep digital division divisions eighth eleventh fasciculus fibers fifth first for fornix fourth from frontal gland gray gyri gyrus hippocampus horn in inferior internal lateral lobe lobule lobules longitudinal matter medial middle muscle nerve nerves ninth nuclei nucleus occipital of optic part pituitary plexus posterior quadratus radiation region reticular root roots second segment segments seventh sixth spinal sulcus superficial superior tenth thalamic thalamus the third to tract trunk trunks twelfth vermis white with'.split(' '));
const words = (t: string) => t.toLowerCase().match(/[a-z0-9]+/g)!;

it('every part has a card, and no card is left over', () => expect(Object.keys(CARDS).sort()).toEqual(atlas.parts.map((p) => p.id).sort()));
for (const u of atlas.units) describe(u.title, () => {
  const parts = atlas.parts.filter((p) => p.unit === u.id), withClues = parts.filter((p) => CARDS[p.id]!.clues), ids = new Set(parts.map((p) => p.id));
  it('cards are complete and name their sources', () => {
    for (const p of parts) { const c = CARDS[p.id]!; for (const k of ['what', 'does', 'link'] as const) expect(c[k].length, `${p.id}.${k}`).toBeGreaterThan(20); expect(c.sources.length, p.id).toBeGreaterThan(0); for (const s of c.sources) { expect(s.url).toMatch(/^https:\/\//); expect(s.title).not.toBe(''); } expect(typeof c.verified).toBe('boolean'); }
  });
  it('function lines are only on checked cards, and never contain the name they ask for', () => {
    for (const p of withClues) for (const c of Object.values(CARDS[p.id]!.clues!)) {
      const text = words(c.text); expect(CARDS[p.id]!.verified, p.id).toBe(true);
      for (const n of [p.name, ...p.synonyms]) { if (words(n).some((w) => !COMMON.has(w))) expect(` ${text.join(' ')} `, p.id).not.toContain(` ${words(n).join(' ')} `); for (const w of words(n)) if (!COMMON.has(w)) expect(text, `${p.id}: ${w}`).not.toContain(w); }
    }
  });
  it('function lines stay short and point only to other parts of the unit', () => { for (const p of withClues) for (const c of Object.values(CARDS[p.id]!.clues!)) { expect(c.text.length, p.id).toBeLessThanOrEqual(115); expect(c.fits, p.id).not.toContain(p.id); for (const f of c.fits) expect(ids.has(f), `${p.id} → ${f}`).toBe(true); } });
  it('has something to learn at every level, and color groups that all show', () => { for (const l of [1, 2, 3]) { expect(parts.some((p) => p.level <= l)).toBe(true); expect(withClues.some((p) => p.level <= l)).toBe(true); } expect(legend(atlas, u, 'dark').map((g) => g.name)).toEqual(groupsOf(u).map((g) => g.name)); expect(groupsOf(u).length).toBeGreaterThan(1); });
  it('every mesh a click can hit has a name', () => { for (const p of parts) for (const m of p.meshes) expect(partOfMesh(atlas, m), m).not.toBeNull(); });
});
