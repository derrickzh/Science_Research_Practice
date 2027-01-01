import { describe, expect, it } from 'vitest';
import { MODES, type Mode, type Part, type Unit } from '../src/data/types';
import { addDays } from '../src/logic/days';
import type { Memory } from '../src/logic/memory';
import { daysNeeded, dueByDay, fillDay, forecast, MOST, paceOf, planSteps, progressOf, reviewDays, speedOf } from '../src/logic/plan';
import { atlas } from './helpers';

const min = 60_000, today = '2027-01-04', speed = speedOf([]), modes = MODES.map((m) => m.id), basics = (u: Unit): Part[] => atlas.parts.filter((p) => p.unit === u.id && p.level === 1);
const plan = (more: Partial<Parameters<typeof planSteps>[0]> = {}) => planSteps({ units: atlas.units, modes, pool: basics, passed: () => false, focus: [], only: false, speed, ...more });
const load = (work: number, due: number[] = [], spent = 0) => ({ work: work * min, due: due.map((m) => m * min), spent: spent * min }), memory = (due: string, partId = 'x'): Memory => ({ partId, track: 'name', due, last: '2027-01-01', known: true, slip: {} as Memory['slip'] });

describe('the order of steps', () => {
  it('takes each unit through all steps', () => { const s = plan(); expect(s.slice(0, modes.length).map((x) => `${x.unit.id} ${x.mode}`)).toEqual(modes.map((m) => `lobes-gyri ${m}`)); expect(s.reduce((n, x) => n + x.total, 0)).toBe(109 * modes.length); });
  it('puts the units that matter most first, or keeps only those', () => { expect(plan({ focus: ['tracts', 'cerebellum'] }).map((s) => s.unit.id).filter((u, i, l) => l.indexOf(u) === i).slice(0, 3)).toEqual(['tracts', 'cerebellum', 'lobes-gyri']); expect(new Set(plan({ focus: ['cerebellum'], only: true }).map((s) => s.unit.id))).toEqual(new Set(['cerebellum'])); expect(plan({ only: true })).toHaveLength(13 * modes.length); });
  it('lets small units share a session', () => { const s = plan().filter((x) => ['deep-nuclei', 'cord-segments', 'tracts'].includes(x.unit.id)).slice(0, 4).map((x) => `${x.unit.id} ${x.mode}`); expect(s).toEqual(['deep-nuclei learn', 'cord-segments learn', 'tracts learn', 'deep-nuclei cards']); });
  it('knows what is done', () => { const s = plan({ passed: (p, m) => p.unit === 'lobes-gyri' && m === 'learn' }); expect(s.find((x) => x.left)!.mode).toBe('cards'); expect(progressOf(s)).toBe(1); expect(progressOf(plan({ passed: () => true }))).toBe(100); });
});
describe('my speed', () => {
  const log = (n: number, ms: number, passed = true) => Array.from({ length: n }, () => ({ mode: 'find' as Mode, ms, passed }));
  it('is a guess until there is enough to go by', () => { expect(speedOf(log(14, 1000))('find')).toBe(speed('find')); expect(speedOf(log(20, 4000))('find')).toBe(4000); expect(speedOf(log(20, 4000))('recall')).toBe(speed('recall')); });
  it('takes the middle, so one long break changes little, and adds the repeats that misses cause', () => { expect(speedOf([...log(19, 4000), ...log(1, 600_000)])('find')).toBe(4000); expect(speedOf([...log(10, 4000), ...log(10, 4000, false)])('find')).toBe(8000); });
});
describe('the finish date', () => {
  it('comes from the minutes a day, with reviews in between', () => { expect(daysNeeded(load(10), 10)).toBe(0); expect(daysNeeded(load(20), 10)).toBe(1); expect(daysNeeded(load(100), 10)).toBeGreaterThan(9); expect(daysNeeded(load(100), 10)).toBeLessThan(14); expect(daysNeeded(load(10), 0)).toBe(Infinity); });
  it('counts what I did today', () => expect(daysNeeded(load(10, [], 10), 10)).toBe(1));
  it('lets reviews go first', () => expect(daysNeeded(load(10, [25]), 10)).toBe(3));
  it('moves up with a higher goal', () => { const at = (m: number) => forecast(load(200), today, m, null, null).finish!; expect(at(20) < at(10)).toBe(true); });
  it('uses my real pace once there are four days of it, missed days included', () => {
    const time = new Map([[addDays(today, -4), 20 * min], [addDays(today, -1), 20 * min]]); expect(paceOf(time, today)).toBe(10); expect(paceOf(new Map([[addDays(today, -3), 30 * min]]), today)).toBeNull(); expect(paceOf(new Map([[addDays(today, -40), 30 * min]]), today)).toBeNull();
    expect(forecast(load(50), today, 30, 10, null)).toMatchObject({ pace: 10, byGoal: false }); expect(forecast(load(50), today, 30, null, null)).toMatchObject({ pace: 30, byGoal: true });
  });
});
describe('a target date', () => {
  const to = (days: number, work: number, goal = 10) => forecast(load(work), today, goal, null, addDays(today, days)).target!;
  it('leaves the last days for review', () => { expect([1, 3, 5, 10, 30].map(reviewDays)).toEqual([0, 1, 2, 3, 5]); expect(to(30, 50).reviewFrom).toBe(addDays(today, 25)); expect(to(30, 50).enough).toBe(true); });
  it('says when the minutes are not enough, and how many would be', () => { const t = to(20, 300); expect(t.enough).toBe(false); expect(t.needed!).toBeGreaterThan(10); expect(to(20, 300, t.needed!).enough).toBe(true); expect(to(20, 300, t.needed! - 1).enough).toBe(false); });
  it('says when no number of minutes is enough', () => { expect(to(3, 5000)).toMatchObject({ enough: false, needed: null }); expect(daysNeeded(load(5000), MOST)).toBeGreaterThan(3); });
  it('knows a date that has passed, and the review days', () => { expect(to(-1, 50)).toMatchObject({ past: true, enough: false, needed: null }); expect(to(4, 50).reviewing).toBe(false); expect(to(2, 50).reviewing).toBe(false); expect(to(1, 50).reviewing).toBe(false); expect(forecast(load(50), addDays(today, 27), 10, null, addDays(today, 30)).target!.reviewFrom).toBe(addDays(today, 29)); });
  it('is met when nothing is left', () => expect(to(1, 0)).toMatchObject({ enough: true }));
});
describe('missed days', () => {
  it('never put more than my minutes on one day', () => {
    const cost = () => 10_000, due = Array.from({ length: 200 }, (_, i) => memory(addDays(today, -i), `p${i}`)), day = fillDay(10 * min, due, plan(), cost);
    expect(day.reviews).toHaveLength(60); expect(day.waiting).toBe(140); expect(day.steps).toHaveLength(0);
  });
  it('spread the work again: a little more each day, not all at once', () => { const before = forecast(load(150), today, 10, null, addDays(today, 30)).target!, after = forecast(load(150), addDays(today, 5), 10, null, addDays(today, 30)).target!; expect(before.enough).toBe(true); expect(after.needed!).toBeGreaterThan(before.needed!); expect(after.needed!).toBeLessThan(before.needed! * 2); });
  it('put everything overdue on today, to be spread from there', () => expect(dueByDay([memory('2026-12-20'), memory(today), memory(addDays(today, 2))], today, () => 5)).toEqual([10, 0, 5]));
});
describe('filling today', () => {
  it('takes due reviews first, then new steps, up to the minutes', () => { const d = fillDay(10 * min, [memory(today), memory(today)], plan(), () => min); expect(d.reviews).toHaveLength(2); expect(d.steps[0]!.mode).toBe('learn'); const ms = d.steps.slice(0, -1).reduce((n, s) => n + s.ms, 0); expect(ms).toBeLessThan(8 * min); });
  it('is empty when the time is used up', () => expect(fillDay(0, [memory(today)], plan(), () => min)).toMatchObject({ reviews: [], waiting: 1, steps: [] }));
});
