import { expect, it } from 'vitest';
import cards from '../content/cards/deep-limbic.json';
import type { Card } from '../src/data/types';
import { deep } from './helpers';
it('every part of the unit has a complete card, and no card is left over', () => {
  const all = cards as Record<string, Card>; expect(Object.keys(all).sort()).toEqual(deep.map((p) => p.id).sort());
  for (const [id, c] of Object.entries(all)) { for (const k of ['what', 'does', 'link'] as const) expect(c[k].length, `${id}.${k}`).toBeGreaterThan(20); expect(c.sources.length).toBeGreaterThan(0); for (const s of c.sources) { expect(s.url).toMatch(/^https:\/\//); expect(s.title).not.toBe(''); } expect(typeof c.verified).toBe('boolean'); }
});
