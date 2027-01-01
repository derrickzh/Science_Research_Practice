import { afterEach, describe, expect, it } from 'vitest';
import { addDays, dayIn, dayOf, daysTo, isDay, weekOf } from '../src/logic/days';
import { goalOn, setGoal, streakOf, timeByDay, type Goal } from '../src/logic/streak';

const min = 60_000, zone = process.env.TZ; afterEach(() => { process.env.TZ = zone; });
const in_ = (tz: string) => { process.env.TZ = tz; };
const days = (...list: [string, number][]) => new Map(list.map(([d, m]) => [d, m * min]));
const run = (time: Map<string, number>, today: string, goals: Goal[] = [], daily: string[] = []) => streakOf(time, goals, new Set(daily), today);

describe('days', () => {
  it('count across months, leap years and the new year', () => { expect(addDays('2028-02-28', 1)).toBe('2028-02-29'); expect(addDays('2026-12-31', 1)).toBe('2027-01-01'); expect(daysTo('2026-12-25', '2027-01-04')).toBe(10); });
  it('start the week on Monday', () => { expect(weekOf('2027-01-01')).toBe('2026-12-28'); expect(weekOf('2026-12-28')).toBe('2026-12-28'); expect(weekOf('2027-01-03')).toBe('2026-12-28'); expect(weekOf('2027-01-04')).toBe('2027-01-04'); });
  it('knows a real date from a wrong one', () => { expect(isDay('2027-02-28')).toBe(true); for (const v of ['2027-02-30', '2027-2-3', '', null, 5]) expect(isDay(v)).toBe(false); });
  it('change at local midnight', () => { in_('America/Los_Angeles'); const late = Date.parse('2027-03-02T07:59:59Z'); expect(dayOf(late)).toBe('2027-03-01'); expect(dayOf(late + 1000)).toBe('2027-03-02'); });
});
describe('the streak', () => {
  it('grows on days that reach the goal', () => { const s = run(days(['2027-01-04', 10], ['2027-01-05', 12], ['2027-01-06', 10]), '2027-01-06'); expect(s.now).toBe(3); expect(s.days.get('2027-01-06')).toBe('done'); });
  it('waits for today instead of breaking', () => { const s = run(days(['2027-01-04', 10], ['2027-01-05', 3]), '2027-01-05'); expect(s.now).toBe(1); expect(s.days.get('2027-01-05')).toBe('open'); });
  it('counts a day with the Daily 10, however short', () => expect(run(days(['2027-01-04', 2]), '2027-01-04', [], ['2027-01-04']).now).toBe(1));
  it('freezes one missed day a week, and only one', () => {
    const one = run(days(['2027-01-04', 10], ['2027-01-06', 10]), '2027-01-06'); expect(one.now).toBe(2); expect(one.days.get('2027-01-05')).toBe('frozen'); expect(one.freezeLeft).toBe(false);
    const two = run(days(['2027-01-04', 10], ['2027-01-07', 10]), '2027-01-07'); expect(two.now).toBe(1); expect(two.best).toBe(1); expect(two.days.get('2027-01-06')).toBe('missed');
  });
  it('has a new freeze on Monday', () => { const s = run(days(['2027-01-09', 10], ['2027-01-12', 10]), '2027-01-12'); expect(s.now).toBe(2); expect([s.days.get('2027-01-10'), s.days.get('2027-01-11')]).toEqual(['frozen', 'frozen']); });
  it('keeps no freeze for a streak that has not started', () => { const s = run(days(['2027-01-04', 1], ['2027-01-06', 10]), '2027-01-06'); expect(s.days.get('2027-01-04')).toBe('missed'); expect(s.freezeLeft).toBe(true); });
  it('is zero before the first answer', () => expect(run(new Map(), '2027-01-04')).toMatchObject({ now: 0, best: 0, freezeLeft: true }));
  it('survives both clock changes', () => {
    in_('America/New_York');
    for (const start of ['2027-03-12', '2027-11-05']) { const log = [0, 1, 2, 3, 4].map((i) => ({ at: Date.parse(`${addDays(start, i)}T23:30:00${start < '2027-06' ? (i < 2 ? '-05:00' : '-04:00') : i < 2 ? '-04:00' : '-05:00'}`), ms: 10 * min })); expect(run(timeByDay(log), addDays(start, 4)).now, start).toBe(5); }
  });
  it('keeps the day of old answers when I travel', () => { in_('America/Los_Angeles'); const at = Date.parse('2027-01-05T06:00:00Z'), a = { at, ms: 10 * min, day: dayOf(at) }; expect(a.day).toBe('2027-01-04'); in_('Asia/Tokyo'); expect(dayIn(a)).toBe('2027-01-04'); expect(dayOf(at)).toBe('2027-01-05'); });
  it('puts an answer after midnight on the new day', () => { in_('Europe/Paris'); const t = timeByDay([{ at: new Date(2027, 0, 4, 23, 59, 30).getTime(), ms: 9 * min }, { at: new Date(2027, 0, 5, 0, 0, 30).getTime(), ms: 2 * min }]); expect([...t]).toEqual([['2027-01-04', 9 * min], ['2027-01-05', 2 * min]]); });
});
describe('a changed goal', () => {
  it('counts from the day it is set', () => { let g = setGoal([], '2027-01-04', 5); g = setGoal(g, '2027-01-06', 20); expect(goalOn(g, '2027-01-05')).toBe(5); expect(goalOn(g, '2027-01-06')).toBe(20); const s = run(days(['2027-01-04', 6], ['2027-01-05', 6], ['2027-01-06', 6]), '2027-01-06', g); expect(s.now).toBe(2); expect(s.days.get('2027-01-06')).toBe('open'); });
  it('replaces an earlier choice of the same day', () => expect(setGoal(setGoal([], '2027-01-04', 5), '2027-01-04', 15)).toEqual([{ from: '2027-01-04', minutes: 15 }]));
  it('is ten minutes until I choose', () => expect(goalOn([], '2027-01-04')).toBe(10));
});
