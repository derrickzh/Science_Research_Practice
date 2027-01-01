// The study plan: which steps are left, how long they take, when they will be done, and what to do next.
import type { LoggedMode, Mode, Part, Unit } from '../data/types';
import { addDays, daysTo, type Day } from './days';
import type { Memory } from './memory';

export interface PlanStep { unit: Unit; mode: Mode; total: number; left: number; ms: number }
interface PlanInput { units: readonly Unit[]; modes: readonly Mode[]; pool: (u: Unit, m: Mode) => readonly Part[]; passed: (p: Part, m: Mode) => boolean; focus: readonly string[]; only: boolean; speed: Speed }

/** Units with fewer parts than this join their neighbor, so that a sitting is worth opening the app for. */
export const SMALL = 7;
/** All steps in order: the units that matter most first, and within a unit all steps in turn. Small units that follow each other take their steps together. */
export function planSteps({ units, modes, pool, passed, focus, only, speed }: PlanInput): PlanStep[] {
  const first = focus.map((id) => units.find((u) => u.id === id)).filter((u): u is Unit => !!u), rest = only && first.length ? [] : units.filter((u) => !first.includes(u)), blocks: Unit[][] = [];
  for (const list of [first, rest]) for (let i = 0, block: Unit[] = []; i < list.length; i++) {
    block.push(list[i]!); const size = block.reduce((n, u) => n + pool(u, modes[0]!).length, 0);
    if (size >= SMALL || i === list.length - 1) { blocks.push(block); block = []; }
  }
  return blocks.flatMap((block) => modes.flatMap((mode) => block.map((unit) => { const all = pool(unit, mode), left = all.filter((p) => !passed(p, mode)).length; return { unit, mode, total: all.length, left, ms: left * speed(mode) }; }))).filter((s) => s.total > 0);
}
export const progressOf = (steps: readonly PlanStep[]) => { const all = steps.reduce((n, s) => n + s.total, 0), left = steps.reduce((n, s) => n + s.left, 0); return all ? Math.floor((100 * (all - left)) / all) : 0; };

// ---------- my own speed ----------
export type Speed = (m: Mode) => number; // milliseconds to get one part through a step, with the repeats that misses cause
const GUESS: Record<Mode, number> = { learn: 24_000, cards: 16_000, find: 9_000, quiz: 13_000, recall: 11_000, match: 7_000, both: 20_000, trace: 22_000 }, ENOUGH = 15, RECENT = 60;
export function speedOf(log: readonly { mode: LoggedMode; ms: number; passed: boolean }[]): Speed {
  const mine = new Map<LoggedMode, { ms: number; passed: boolean }[]>();
  for (const a of log) if (a.ms > 0) { const l = mine.get(a.mode) ?? []; l.push(a); mine.set(a.mode, l); }
  const out = new Map<Mode, number>();
  for (const mode of Object.keys(GUESS) as Mode[]) {
    const l = (mine.get(mode) ?? []).slice(-RECENT); if (l.length < ENOUGH) { out.set(mode, GUESS[mode]); continue; }
    const sorted = l.map((a) => a.ms).sort((a, b) => a - b), middle = sorted[Math.floor(sorted.length / 2)]!, tries = Math.min(3, l.length / Math.max(1, l.filter((a) => a.passed).length));
    out.set(mode, middle * tries);
  }
  return (m) => out.get(m)!;
}

// ---------- looking ahead ----------
/** New work comes back as reviews: about a third of the time it took, after about 3, 11 and 33 days. */
const LAGS = [3, 11, 33], SHARE = 0.3, FAR = 3650;
interface Load { work: number; due: readonly number[]; spent: number } // milliseconds: new work left, reviews by day from today (day 0 holds everything overdue), already studied today
/** Days until the new work is done at this many minutes a day, reviews first. 0 means today. Each day holds its minutes and no more, so a backlog is spread out. */
export function daysNeeded({ work, due, spent }: Load, minutes: number): number {
  if (work <= 0) return 0; if (minutes <= 0) return Infinity;
  const reviews: number[] = [...due]; let waiting = 0, left = work;
  for (let d = 0; d < FAR; d++) {
    let room = Math.max(0, minutes * 60_000 - (d === 0 ? spent : 0)); waiting += reviews[d] ?? 0;
    const r = Math.min(room, waiting); waiting -= r; room -= r; const fresh = Math.min(room, left); left -= fresh;
    if (left <= 0) return d; if (fresh > 0) for (const lag of LAGS) reviews[d + lag] = (reviews[d + lag] ?? 0) + fresh * SHARE;
  }
  return Infinity;
}
/** Days kept free of new parts at the end, for going over everything. `days`: from today to the target. */
export const reviewDays = (days: number) => (days >= 14 ? 5 : days >= 7 ? 3 : days >= 4 ? 2 : days >= 2 ? 1 : 0);
export interface Forecast {
  finish: Day | null;       // at `pace` minutes a day; null when it would take years
  pace: number; byGoal: boolean; // byGoal: too few days of study to know my pace, so the goal stands in
  target: null | { day: Day; days: number; reviewFrom: Day; reviewing: boolean; enough: boolean; needed: number | null; past: boolean }; // needed: minutes a day that would be enough; null when not even MOST is
}
export const MOST = 240; // minutes a day that I would still call possible
export function forecast(load: Load, today: Day, goal: number, pace: number | null, target: Day | null): Forecast {
  const at = pace ?? goal, n = daysNeeded(load, at), finish = Number.isFinite(n) ? addDays(today, n) : null; let plan: Forecast['target'] = null;
  if (target) {
    const days = daysTo(today, target), keep = reviewDays(days), last = days - keep - (keep ? 1 : 0), past = days < 0, fits = (m: number) => load.work <= 0 || (last >= 0 && daysNeeded(load, m) <= last);
    let needed: number | null = null; if (!past && fits(MOST)) { let lo = 1, hi = MOST; while (lo < hi) { const mid = (lo + hi) >> 1; if (fits(mid)) hi = mid; else lo = mid + 1; } needed = lo; }
    plan = { day: target, days, reviewFrom: addDays(target, -keep), reviewing: !past && keep > 0 && days <= keep, enough: !past && fits(goal), needed, past };
  }
  return { finish, pace: at, byGoal: pace === null, target: plan };
}
/** Minutes a day over the last two weeks, missed days included. Null until there are four days to go by. */
export function paceOf(time: ReadonlyMap<Day, number>, today: Day): number | null {
  const first = [...time.keys()].filter((d) => d <= today).sort()[0]; if (!first) return null;
  const days = Math.min(14, daysTo(first, today)); if (days < 4) return null; let ms = 0; for (let i = 1; i <= days; i++) ms += time.get(addDays(today, -i)) ?? 0; // today is not over
  const pace = ms / 60_000 / days; return pace < 1 ? null : pace;
}
/** Reviews by day, as milliseconds. Everything overdue falls on today. */
export function dueByDay(memories: readonly Memory[], today: Day, cost: (m: Memory) => number): number[] {
  const out: number[] = []; for (const m of memories) { const d = Math.max(0, daysTo(today, m.due)); if (d < FAR) out[d] = (out[d] ?? 0) + cost(m); } return Array.from(out, (x) => x ?? 0);
}

// ---------- today ----------
export interface Today { reviews: Memory[]; waiting: number; steps: PlanStep[] } // waiting: due reviews that do not fit today and move to the next days
/** Fills the minutes that are left today: due reviews first, then new steps. */
export function fillDay(ms: number, due: readonly Memory[], steps: readonly PlanStep[], cost: (m: Memory) => number): Today {
  let room = ms; const reviews: Memory[] = []; for (const m of due) { if (room <= 0) break; reviews.push(m); room -= cost(m); }
  const next: PlanStep[] = []; for (const s of steps) { if (room <= 0) break; if (s.left) { next.push(s); room -= s.ms; } }
  return { reviews, waiting: due.length - reviews.length, steps: next };
}
