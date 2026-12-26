import type { Mode, Part } from '../data/types';

export interface Stat { tries: number; passed: number; lastPassed: boolean; lastAt: number }
export type Stats = Record<string, Partial<Record<Mode, Stat>>>;

export const ROUND = { min: 7, size: 10, max: 12 };

export function shuffle<T>(list: T[], random = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}

/** New parts first (lowest level first), then the ones missed last time, then those not seen for longest. */
export function pickRound(pool: Part[], stats: Stats, mode: Mode, random = Math.random): Part[] {
  if (pool.length <= ROUND.max) return shuffle(pool, random);
  const mixed = shuffle(pool, random), stat = (p: Part) => stats[p.id]?.[mode];
  const fresh = mixed.filter((p) => !stat(p)?.passed).sort((a, b) => a.level - b.level);
  const known = mixed.filter((p) => stat(p)?.passed).sort((a, b) => Number(stat(a)!.lastPassed) - Number(stat(b)!.lastPassed) || stat(a)!.lastAt - stat(b)!.lastAt);
  const left = fresh.length, size = left > ROUND.max || left === 0 ? ROUND.size : Math.max(ROUND.min, left); // finish the step when the rest fits in one round
  return shuffle([...fresh, ...known].slice(0, size), random);
}

export const passedIn = (pool: Part[], stats: Stats, mode: Mode) => pool.filter((p) => stats[p.id]?.[mode]?.passed).length;
