import { describe, expect, it } from 'vitest';
import cards from '../content/cards/deep-limbic.json';
import type { Card } from '../src/data/types';
import { deep } from './helpers';
it('every part of the unit has a complete card, and no card is left over', () => {
  const all = cards as Record<string, Card>; expect(Object.keys(all).sort()).toEqual(deep.map((p) => p.id).sort());
  for (const [id, c] of Object.entries(all)) { for (const k of ['what', 'does', 'link'] as const) expect(c[k].length, `${id}.${k}`).toBeGreaterThan(20); expect(c.sources.length).toBeGreaterThan(0); for (const s of c.sources) { expect(s.url).toMatch(/^https:\/\//); expect(s.title).not.toBe(''); } expect(typeof c.verified).toBe('boolean'); }
});

describe('function clues', () => {
  const all = cards as Record<string, Card>, withClues = deep.filter((p) => all[p.id]!.clues), words = (t: string) => t.toLowerCase().match(/[a-z0-9]+/g)!;
  it('are only on checked cards, and only the lentiform nucleus has none', () => { for (const p of withClues) expect(all[p.id]!.verified, p.id).toBe(true); expect(deep.filter((p) => !all[p.id]!.clues).map((p) => p.id)).toEqual(['lentiform-nucleus']); });
  it('never contain the name they ask for', () => {
    const common = ['of', 'body', 'gland', 'nucleus', 'nuclei', 'internal', 'the', 'matter', 'complex', 'lobe', 'optic', 'lateral', 'medial', 'pituitary', 'fornix'];
    for (const p of withClues) for (const c of Object.values(all[p.id]!.clues!)) { const text = words(c.text); for (const n of [p.name, ...p.synonyms]) { expect(` ${text.join(' ')} `, p.id).not.toContain(` ${words(n).join(' ')} `); for (const w of words(n)) if (!common.includes(w)) expect(text, `${p.id}: ${w}`).not.toContain(w); } }
  });
  it('point only to structures in the unit, never to themselves, and stay short', () => { for (const p of withClues) for (const c of Object.values(all[p.id]!.clues!)) { expect(c.text.length, p.id).toBeLessThanOrEqual(115); expect(c.fits).not.toContain(p.id); for (const f of c.fits) expect(all[f], `${p.id} → ${f}`).toBeDefined(); } });
});
