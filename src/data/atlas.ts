import { makeJudge } from '../logic/answers';
import { MODES, type Atlas, type Card, type Level, type Mode, type Part, type Unit } from './types';
import deepCards from '../../content/cards/deep-limbic.json';

export const CARDS: Record<string, Card> = { ...(deepCards as Record<string, Card>) };
/** Units that can be studied so far. */
export const OPEN_UNITS = ['deep-limbic'];

export async function loadAtlas() {
  const res = await fetch(`${import.meta.env.BASE_URL}assets/parts.json`);
  if (!res.ok) throw new Error(`parts.json: ${res.status}`);
  const atlas = (await res.json()) as Atlas;
  return { atlas, judge: makeJudge(atlas.parts), part: new Map(atlas.parts.map((p) => [p.id, p])), unit: new Map(atlas.units.map((u) => [u.id, u])) };
}
export type Data = Awaited<ReturnType<typeof loadAtlas>>;
export const partsOf = (d: Data, unit: Unit): Part[] => d.atlas.parts.filter((p) => p.unit === unit.id);
/** The parts a step asks about. The function steps use only parts with a checked card that has a function line. */
export const poolFor = (d: Data, unit: Unit, level: Level, mode: Mode): Part[] => partsOf(d, unit).filter((p) => p.level <= level && (MODES.find((m) => m.id === mode)!.about === 'place' || (CARDS[p.id]?.verified && CARDS[p.id]!.clues)));
/** Common names worth showing next to the standard term. Abbreviations are left out. */
export const alsoKnown = (p: Part) => p.synonyms.filter((s) => !/^[A-Z0-9]{2,4}$/.test(s)).slice(0, 2);
