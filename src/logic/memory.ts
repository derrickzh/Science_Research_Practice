// What I still remember. Every part has three memories of its own: its name, its place and its function. Each is scheduled by FSRS.
import { createEmptyCard, fsrs, Rating, type Card as Slip, type Grade } from 'ts-fsrs';
import type { LoggedMode, Mode, Part } from '../data/types';
import { addDays, dayIn, dayOf, daysTo, noonOf, type Day } from './days';

export type Track = 'name' | 'place' | 'function';
export const TRACKS: { id: Track; mode: Mode }[] = [{ id: 'name', mode: 'recall' }, { id: 'place', mode: 'find' }, { id: 'function', mode: 'quiz' }]; // mode: how it is asked in a review
/** The fields of an answer that this file reads. */
export interface Logged { partId: string; mode: LoggedMode; passed: boolean; clean: boolean; ms: number; at: number; day?: Day; named?: boolean; told?: boolean; found?: boolean }

/** What one answer says about each memory: known or not. */
function saysAbout(a: Logged): [Track, boolean][] {
  switch (a.mode) {
    case 'learn': case 'recall': return [['name', a.clean]];
    case 'find': return [['place', a.clean]];
    case 'cards': case 'quiz': case 'match': return [['function', a.clean]];
    case 'both': return a.clean ? [['name', true], ['function', true]] : a.named === undefined ? [] : [['name', a.named], ['function', !!a.told]];
    case 'trace': return a.clean ? [['name', true], ['place', true], ['function', true]] : a.named === undefined ? [] : [['name', a.named], ...(a.found ? [['place', true], ['function', true]] : [['function', false]]) as [Track, boolean][]]; // a wrong click cannot tell which of the two was missing. The question was about the function, so that one comes back
    default: return []; // steps that gave letters away
  }
}
/** Milliseconds: faster than the first is easy, slower than the second is hard. Typing gets time for each letter. */
const PACE: Partial<Record<LoggedMode, (name: string) => [number, number]>> = {
  recall: (n) => [2500 + 180 * n.length, 12_000 + 450 * n.length], learn: (n) => [0, 20_000 + 450 * n.length], find: () => [3000, 15_000], quiz: () => [5000, 30_000],
};
export function grade(a: Logged, known: boolean, name: string): Grade {
  if (!known) return Rating.Again; const pace = PACE[a.mode]?.(name); if (!pace || a.ms <= 0) return Rating.Good;
  return a.ms < pace[0] ? Rating.Easy : a.ms > pace[1] ? Rating.Hard : Rating.Good;
}

export interface Memory { partId: string; track: Track; due: Day; last: Day; known: boolean; slip: Slip }
export type Memories = Map<string, Memory>;
export const memoryKey = (partId: string, track: Track) => `${partId}|${track}`;
const scheduler = fsrs({ enable_fuzz: false, enable_short_term: false, maximum_interval: 365 }); // whole days only, and the same answer always gives the same plan

/** Replays all answers, in order. Each memory is graded once a day, by the worst answer of that day, so repeating a part right after seeing it changes nothing. */
export function remember(log: readonly Logged[], nameOf: (partId: string) => string | undefined): Memories {
  const days = new Map<string, Map<Day, Grade>>();
  for (const a of log) {
    const name = nameOf(a.partId); if (name === undefined) continue;
    for (const [track, known] of saysAbout(a)) { const key = memoryKey(a.partId, track), mine = days.get(key) ?? new Map<Day, Grade>(), day = dayIn(a), g = grade(a, known, name); mine.set(day, Math.min(g, mine.get(day) ?? g) as Grade); days.set(key, mine); }
  }
  const out: Memories = new Map();
  for (const [key, mine] of days) {
    const [partId, track] = key.split('|') as [string, Track], order = [...mine].sort(([a], [b]) => (a < b ? -1 : 1)); let slip = createEmptyCard(noonOf(order[0]![0]));
    for (const [day, g] of order) slip = scheduler.next(slip, noonOf(day), g).card;
    const [last, g] = order.at(-1)!; out.set(key, { partId, track, last, known: g !== Rating.Again, slip, due: addDays(last, Math.max(1, daysTo(last, dayOf(slip.due)))) });
  }
  return out;
}
/** How likely it is, from 0 to 1, that I still know it today. */
export const strength = (m: Memory, today: Day) => scheduler.get_retrievability(m.slip, noonOf(today < m.last ? m.last : today), false);

/** Due memories of these parts, the weakest first. `asks` leaves out what a part cannot be asked, such as a function that is not verified. */
export function dueOn(memories: Memories, today: Day, parts: readonly Part[], asks: (p: Part, t: Track) => boolean): Memory[] {
  return mine(memories, parts, asks).filter((m) => m.due <= today).sort(weaker(today));
}
/** The weakest memories that have not come up today, due or not. For the days before a test. */
export const weakestOn = (memories: Memories, today: Day, parts: readonly Part[], asks: (p: Part, t: Track) => boolean): Memory[] => mine(memories, parts, asks).filter((m) => m.last < today).sort(weaker(today));
const mine = (memories: Memories, parts: readonly Part[], asks: (p: Part, t: Track) => boolean) => parts.flatMap((p) => TRACKS.flatMap(({ id }) => { const m = memories.get(memoryKey(p.id, id)); return m && asks(p, id) ? [m] : []; }));
const weaker = (today: Day) => (a: Memory, b: Memory) => strength(a, today) - strength(b, today) || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0);
