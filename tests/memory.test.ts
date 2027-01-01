import { describe, expect, it } from 'vitest';
import type { Part } from '../src/data/types';
import { daysTo } from '../src/logic/days';
import { dueOn, grade, remember, strength, weakestOn, type Logged } from '../src/logic/memory';
import { deep, part } from './helpers';

const name = (id: string) => deep.find((p) => p.id === id)?.name, noon = (d: string) => new Date(`${d}T12:00:00`).getTime(), all = (_: Part) => true;
const a = (day: string, mode: Logged['mode'], clean: boolean, more: Partial<Logged> = {}): Logged => ({ partId: 'fornix', mode, clean, passed: clean, ms: 8000, at: noon(day), day, ...more });
const gap = (log: Logged[], track = 'name') => { const m = remember(log, name).get(`fornix|${track}`)!; return daysTo(m.last, m.due); };

describe('spaced repetition', () => {
  it('waits longer after every success, and starts again after a miss', () => {
    const one = gap([a('2027-01-04', 'recall', true)]), two = gap([a('2027-01-04', 'recall', true), a('2027-01-07', 'recall', true)]), three = gap([a('2027-01-04', 'recall', true), a('2027-01-07', 'recall', true), a('2027-01-21', 'recall', true)]);
    expect(one).toBeGreaterThanOrEqual(2); expect(two).toBeGreaterThan(one); expect(three).toBeGreaterThan(two); expect(gap([a('2027-01-04', 'recall', true), a('2027-01-07', 'recall', false)])).toBe(1);
  });
  it('keeps name, place and function apart', () => { const m = remember([a('2027-01-04', 'recall', true), a('2027-01-04', 'find', false), a('2027-01-04', 'quiz', true)], name); expect([...m.keys()].sort()).toEqual(['fornix|function', 'fornix|name', 'fornix|place']); expect(m.get('fornix|place')!.known).toBe(false); expect(m.get('fornix|name')!.known).toBe(true); });
  it('counts help as not known', () => expect(remember([a('2027-01-04', 'recall', false, { passed: true })], name).get('fornix|name')!.known).toBe(false));
  it('grades by speed, with more time for longer names', () => { const g = (ms: number, n: string) => grade(a('2027-01-04', 'recall', true, { ms }), true, n); expect(g(3000, 'Fornix')).toBe(4); expect(g(8000, 'Fornix')).toBe(3); expect(g(16_000, 'Fornix')).toBe(2); expect(g(16_000, 'Posterior perforated substance')).toBe(3); expect(grade(a('2027-01-04', 'recall', false, { ms: 1 }), false, 'Fornix')).toBe(1); });
  it('goes by the worst answer of a day, in any order', () => { const good = a('2027-01-04', 'recall', true), bad = { ...a('2027-01-04', 'recall', false), at: noon('2027-01-04') + 5 }; expect(gap([good, bad])).toBe(1); expect(gap([bad, good])).toBe(1); expect(gap([good, good, good])).toBe(gap([good])); });
  it('a wrong click in Track it down brings back the function, and leaves the place alone', () => { const m = remember([a('2027-01-04', 'trace', false, { found: false, named: true })], name); expect(m.get('fornix|function')!.known).toBe(false); expect(m.get('fornix|name')!.known).toBe(true); expect(m.has('fornix|place')).toBe(false); expect([...remember([a('2027-01-04', 'trace', true, { found: true, named: true })], name).keys()].sort()).toEqual(['fornix|function', 'fornix|name', 'fornix|place']); });
  it('takes both halves of Put it together by themselves', () => { const m = remember([a('2027-01-04', 'both', false, { named: true, told: false })], name); expect(m.get('fornix|name')!.known).toBe(true); expect(m.get('fornix|function')!.known).toBe(false); expect(remember([a('2027-01-04', 'both', false)], name).size).toBe(0); });
  it('ignores the old steps that gave letters away, and parts that are gone', () => expect(remember([a('2027-01-04', 'type', true), a('2027-01-04', 'test', true), a('2027-01-04', 'recall', true, { partId: 'nothing' })], name).size).toBe(0));
  it('does not mind in which order two devices report', () => { const log = [a('2027-01-04', 'recall', true), a('2027-01-07', 'recall', false), a('2027-01-09', 'recall', true)]; expect(remember([...log].reverse(), name).get('fornix|name')!.due).toBe(remember(log, name).get('fornix|name')!.due); });
  it('lists what is due, the weakest first, and only what may be asked', () => {
    const log = [a('2027-01-04', 'recall', true), a('2027-01-04', 'quiz', false), a('2027-01-04', 'recall', true, { partId: 'putamen', ms: 1000 })], m = remember(log, name), parts = [part('fornix'), part('putamen')];
    expect(dueOn(m, '2027-01-04', parts, all)).toEqual([]); const due = dueOn(m, '2027-01-08', parts, all); expect(due.map((d) => d.track)).toEqual(['function', 'name']); expect(strength(due[0]!, '2027-01-08')).toBeLessThan(strength(due[1]!, '2027-01-08'));
    expect(dueOn(m, '2027-01-08', parts, (_, t) => t !== 'function')).toHaveLength(1); expect(weakestOn(m, '2027-01-05', parts, all)).toHaveLength(3); expect(weakestOn(m, '2027-01-04', parts, all)).toHaveLength(0);
  });
});
