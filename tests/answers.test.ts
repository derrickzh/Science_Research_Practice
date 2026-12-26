import { describe, expect, it } from 'vitest';
import { distance, makeJudge, normalize } from '../src/logic/answers';
import { atlas, byName, part } from './helpers';
const { judge, complete } = makeJudge(atlas.parts);
const kind = (text: string, name: string) => judge(text, byName(name)).kind;

describe('accepts', () => {
  it.each(atlas.parts.map((p) => [p.name, p] as const))('its own name: %s', (name, p) => expect(judge(name, p)).toMatchObject({ kind: 'right', typo: false }));
  it('every synonym of every part', () => { for (const p of atlas.parts) for (const s of p.synonyms) expect(judge(s, p).kind, `${s} for ${p.name}`).toBe('right'); });
  it.each([['amygdala', 'Amygdaloid body'], ['LGN', 'Lateral geniculate body'], ['Mammillary body', 'Mamillary body'], ['mamillary bodies', 'Mamillary body'], ['cerebral white matter', 'White matter of telencephalon'],
    ['CN VII', 'Facial nerve'], ['cn 7', 'Facial nerve'], ['cranial nerve 7', 'Facial nerve'], ['periaqueductal grey substance', 'Periaqueductal gray substance'], ['corpuscallosum', 'Corpus callosum'],
    ['  HIPPOCAMPUS ', 'Hippocampus'], ['left hippocampus', 'Hippocampus'], ['globus pallidum', 'Globus pallidus']])('%s', (text, name) => expect(kind(text, name)).toBe('right'));
  it.each([['hipocampus', 'Hippocampus'], ['hippocmapus', 'Hippocampus'], ['corpus calosum', 'Corpus callosum'], ['thalmus', 'Thalamus'], ['anterior comissure', 'Anterior commissure']])('one typo, and shows the right spelling: %s', (text, name) =>
    expect(judge(text, byName(name))).toEqual({ kind: 'right', typo: true, spelling: name }));
});

describe('never accepts', () => {
  it.each([
    ['superior frontal gyrus', 'Inferior frontal gyrus'], ['inferior frontal gyrus', 'Superior frontal gyrus'], ['anterior commissure', 'Posterior commissure'], ['posterior commissure', 'Anterior commissure'],
    ['abducens nerve', 'Accessory nerve'], ['accessory nerve', 'Abducens nerve'], ['medial geniculate body', 'Lateral geniculate body'], ['hypothalamus', 'Thalamus'], ['thalamus', 'Hypothalamus'],
    ['putamen', 'Lentiform nucleus'], ['caudate nucleus', 'Dorsal striatum'], ['stria terminalis', 'Stria medullaris thalami'], ['adenohypophysis', 'Neurohypophysis'], ['optic tract', 'Optic chiasm'],
    ['interior frontal gyrus', 'Inferior frontal gyrus'], ['anterior frontal gyrus', 'Inferior frontal gyrus'], ['median geniculate body', 'Medial geniculate body'], ['CA1', 'CA2 and CA3'],
    ['cervical segment 3', 'Cervical segment 4'], ['cn vi', 'Facial nerve'], ['', 'Hippocampus'], ['gyrus', 'Hippocampus'], ['fornixx', 'Fornix'],
  ])('%s for %s', (text, name) => expect(kind(text, name)).not.toBe('right'));
  it('the name of a different structure, for any pair in the whole atlas', () => {
    const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x)); let checked = 0;
    for (const p of atlas.parts) for (const q of atlas.parts) { if (p.id === q.id || same(p.meshes, q.meshes)) continue; const shared = [p.name, ...p.synonyms].map(normalize); if (shared.includes(normalize(q.name))) continue; checked++; if (judge(q.name, p).kind === 'right') throw new Error(`"${q.name}" was accepted for ${p.name}`); }
    expect(checked).toBeGreaterThan(180_000);
  });
  it('one letter wrong in a direction word when that makes another direction word', () => { for (const w of ['interior', 'anterior', 'posterior']) expect(kind(`${w} colliculus`, 'Inferior colliculus')).not.toBe('right'); });
});

it('says which structure a wrong name belongs to', () => expect(judge('putamen', part('caudate-nucleus'))).toMatchObject({ kind: 'other', part: { id: 'putamen' } }));
it('asks for a spelling check when the idea is right but the spelling is far off', () => expect(kind('hipocampis', 'Hippocampus')).toBe('near'));
it('no two parts of one unit answer to the same name', () => {
  for (const u of atlas.units) { const seen = new Map<string, string>(); for (const p of atlas.parts.filter((q) => q.unit === u.id)) for (const k of new Set([p.name, ...p.synonyms].map(normalize))) { expect(seen.get(k), `${k} in ${u.id}`).toBeUndefined(); seen.set(k, p.id); } }
});
describe('moving on without Enter', () => {
  it('waits when a longer accepted name could follow', () => { expect(complete('pituitary', part('pituitary-gland'))).toBe(false); expect(complete('caudate', part('caudate-nucleus'))).toBe(false); });
  it('goes at once when nothing longer fits', () => { expect(complete('pituitary gland', part('pituitary-gland'))).toBe(true); expect(complete('Hippocampus', part('hippocampus'))).toBe(true); });
});
it('counts a swap of neighbors as one edit', () => { expect(distance('abcd', 'abdc')).toBe(1); expect(distance('abc', 'abc')).toBe(0); expect(distance('kitten', 'sitting')).toBe(3); });
