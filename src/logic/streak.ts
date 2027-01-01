// The daily goal and the streak. A day counts when I reach the time goal or finish the Daily 10.
import { addDays, dayIn, weekOf, type Day } from './days';

/** The goal from a day on. Raising it later never takes back a day that had counted. */
export interface Goal { from: Day; minutes: number }
export const DEFAULT_GOAL = 10;
export const goalOn = (goals: readonly Goal[], day: Day) => goals.filter((g) => g.from <= day).sort((a, b) => (a.from < b.from ? 1 : -1))[0]?.minutes ?? DEFAULT_GOAL;
export const setGoal = (goals: readonly Goal[], today: Day, minutes: number): Goal[] => [...goals.filter((g) => g.from < today), { from: today, minutes }];

/** Active time of each day: the time spent on answers. Each round stops its clock after 60 seconds without input. */
export function timeByDay(log: readonly { at: number; day?: Day; ms: number }[]): Map<Day, number> {
  const out = new Map<Day, number>(); for (const a of log) { const d = dayIn(a); out.set(d, (out.get(d) ?? 0) + Math.max(0, a.ms || 0)); } return out;
}
export type DayKind = 'done' | 'frozen' | 'missed' | 'open'; // open: today, not done yet
export interface Streak { now: number; best: number; days: Map<Day, DayKind>; freezeLeft: boolean }

/** Walks from my first day to today. One missed day a week, Monday to Sunday, is frozen: the streak neither grows nor breaks. */
export function streakOf(time: Map<Day, number>, goals: readonly Goal[], daily: ReadonlySet<Day>, today: Day): Streak {
  const counts = (d: Day) => daily.has(d) || (time.get(d) ?? 0) >= goalOn(goals, d) * 60_000, first = [...time.keys(), ...daily].filter((d) => d <= today).sort()[0], days = new Map<Day, DayKind>();
  let now = 0, best = 0, spent: Day | null = null; // the week whose freeze is used up
  for (let d = first ?? today; d <= today; d = addDays(d, 1)) {
    if (counts(d)) { now++; best = Math.max(best, now); days.set(d, 'done'); }
    else if (d === today) days.set(d, 'open');
    else if (now > 0 && spent !== weekOf(d)) { spent = weekOf(d); days.set(d, 'frozen'); }
    else { now = 0; days.set(d, 'missed'); }
  }
  return { now, best, days, freezeLeft: spent !== weekOf(today) };
}
