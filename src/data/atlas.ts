import { makeJudge } from '../logic/answers';
import type { Atlas, Card, Part, Unit } from './types';
import deepCards from '../../content/cards/deep-limbic.json';

export const CARDS: Record<string, Card> = { ...(deepCards as Record<string, Card>) };
/** Units that can be studied so far. */
export const OPEN_UNITS = ['deep-limbic'];

export async function loadAtlas() {
  const res = await fetch('/assets/parts.json');
  if (!res.ok) throw new Error(`parts.json: ${res.status}`);
  const atlas = (await res.json()) as Atlas;
  return { atlas, judge: makeJudge(atlas.parts), part: new Map(atlas.parts.map((p) => [p.id, p])), unit: new Map(atlas.units.map((u) => [u.id, u])) };
}
export type Data = Awaited<ReturnType<typeof loadAtlas>>;
export const partsOf = (d: Data, unit: Unit): Part[] => d.atlas.parts.filter((p) => p.unit === unit.id);
/** Common names worth showing next to the standard term. Abbreviations are left out. */
export const alsoKnown = (p: Part) => p.synonyms.filter((s) => !/^[A-Z0-9]{2,4}$/.test(s)).slice(0, 2);
