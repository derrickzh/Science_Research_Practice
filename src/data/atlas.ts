import { makeJudge } from '../logic/answers';
import { MODES, type Atlas, type Card, type Level, type Mode, type Part, type Unit } from './types';

/** Every card, one file per unit in content/cards. */
export const CARDS: Record<string, Card> = Object.assign({}, ...Object.values(import.meta.glob<Record<string, Card>>('../../content/cards/*.json', { eager: true, import: 'default' })));

export async function loadAtlas() {
  const res = await fetch(`${import.meta.env.BASE_URL}assets/parts.json`);
  if (!res.ok) throw new Error(`parts.json: ${res.status}`);
  const atlas = (await res.json()) as Atlas;
  return { atlas, judge: makeJudge(atlas.parts), part: new Map(atlas.parts.map((p) => [p.id, p])), unit: new Map(atlas.units.map((u) => [u.id, u])) };
}
export type Data = Awaited<ReturnType<typeof loadAtlas>>;
export const partsOf = (d: Pick<Data, 'atlas'>, unit: Pick<Unit, 'id'>): Part[] => d.atlas.parts.filter((p) => p.unit === unit.id);
const quizzable = (p: Part, mode: Mode) => MODES.find((m) => m.id === mode)!.about === 'place' || !!(CARDS[p.id]?.verified && CARDS[p.id]!.clues);
/** The parts a step asks about. The function steps use only parts with a checked card that has a function line. */
export const poolFor = (d: Pick<Data, 'atlas'>, unit: Pick<Unit, 'id'>, level: Level, mode: Mode): Part[] => partsOf(d, unit).filter((p) => p.level <= level && quizzable(p, mode));
/** The rest of the unit, nearest level first. A small pool borrows wrong options and extra pairs from here. */
export const spareFor = (d: Pick<Data, 'atlas'>, unit: Pick<Unit, 'id'>, level: Level): Part[] => partsOf(d, unit).filter((p) => p.level > level && quizzable(p, 'quiz')).sort((a, b) => a.level - b.level);
/** Common names worth showing next to the standard term. Abbreviations are left out. */
export const alsoKnown = (p: Part) => p.synonyms.filter((s) => !/^[A-Z0-9]{2,4}$/.test(s)).slice(0, 2);
/** What a part does, in a line that never contains its name. Only from checked cards. */
export const functionOf = (p: Part): string | undefined => (CARDS[p.id]?.verified ? CARDS[p.id]!.clues?.role.text : undefined);
const roots = new Map<string, string[]>();
const BROAD = ['Central nervous system', 'Peripheral nervous system', 'Brain'];
/** A part's place in the anatomy tree, without the levels that nearly all parts of its unit share and without its own name. */
export function placeIn(d: Pick<Data, 'atlas'>, p: Part): string[] {
  let root = roots.get(p.unit);
  if (!root) { const paths = partsOf(d, { id: p.unit }).map((q) => q.parentPath); root = []; for (let same = paths; ; ) { const k: number = root.length, counts = new Map<string, number>(); for (const x of same) if (x[k]) counts.set(x[k]!, (counts.get(x[k]!) ?? 0) + 1); const [name, n] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? ['', 0]; if (n < paths.length * 0.75) break; root.push(name); same = same.filter((x) => x[k] === name); } roots.set(p.unit, root); }
  const own = root.every((n, i) => p.parentPath[i] === n) ? p.parentPath.slice(root.length) : p.parentPath;
  return own.filter((n) => n !== p.name && !BROAD.includes(n));
}
