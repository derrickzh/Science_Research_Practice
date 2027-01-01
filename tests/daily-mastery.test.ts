import { describe, expect, it } from 'vitest';
import type { Part } from '../src/data/types';
import { addDays } from '../src/logic/days';
import { DAILY, pickDaily, seededBy } from '../src/logic/daily';
import { achievements, mastered, passesOf, tally, XP, xpOf } from '../src/logic/mastery';
import { remember, type Logged, type Track } from '../src/logic/memory';
import { atlas, part } from './helpers';

const day = '2027-01-10', basics = atlas.parts.filter((p) => p.level === 1), units = atlas.units.map((u) => u.id), noon = (d: string) => new Date(`${d}T12:00:00`).getTime(), name = (id: string) => atlas.parts.find((p) => p.id === id)?.name;
const a = (d: string, partId: string, mode: Logged['mode'] = 'recall', clean = true): Logged => ({ partId, mode, clean, passed: clean, ms: 8000, at: noon(d), day: d });
const pick = (log: Logged[], d = day, parts: Part[] = basics, asks: (p: Part, t: Track) => boolean = () => true) => pickDaily({ day: d, parts, units, memories: remember(log, name), asks }), unitsOf = (q: { partId: string }[]) => new Set(q.map((x) => part(x.partId).unit));
const some = [...['fornix', 'putamen', 'hippocampus', 'caudate-nucleus'].map((p) => a('2027-01-05', p)), ...basics.filter((p) => p.unit === 'cerebellum').slice(0, 5).map((p) => a('2027-01-04', p.id, 'find', false)), ...basics.filter((p) => p.unit === 'lobes-gyri').slice(0, 8).map((p) => a('2027-01-09', p.id, 'quiz'))];

describe('the Daily 10', () => {
  it('is the same all day and another one tomorrow', () => { expect(pick(some)).toEqual(pick(some)); expect(pick(some, addDays(day, 1))).not.toEqual(pick(some)); });
  it('always has ten different questions', () => { for (let i = 0; i < 40; i++) for (const log of [[], some, some.slice(0, 1)]) { const q = pick(log, addDays(day, i)); expect(q).toHaveLength(DAILY); expect(new Set(q.map((x) => `${x.partId}${x.mode}`)).size).toBe(DAILY); } });
  it('mixes two or three units', () => { for (let i = 0; i < 20; i++) for (const log of [[], some]) expect([2, 3]).toContain(unitsOf(pick(log, addDays(day, i))).size); });
  it('goes for the weak parts', () => { const weak = some.filter((x) => !x.clean).map((x) => x.partId), q = pick(some).map((x) => x.partId); expect(weak.filter((w) => q.includes(w)).length).toBeGreaterThanOrEqual(3); });
  it('never asks me to recall a name I have not met, or an unverified function', () => { expect(pick([]).some((q) => q.mode === 'recall')).toBe(false); expect(pick(some, day, basics, (_, t) => t !== 'function').some((q) => q.mode === 'quiz')).toBe(false); });
  it('copes with a tiny unit', () => { const two = basics.filter((p) => p.unit === 'deep-nuclei'); expect(pick([], day, two).length).toBe(4); });
  it('draws numbers from the text alone', () => { const r = seededBy('x'), s = seededBy('x'); const l = Array.from({ length: 50 }, r); expect(l).toEqual(Array.from({ length: 50 }, s)); expect(l.every((n) => n >= 0 && n < 1)).toBe(true); expect(new Set(l).size).toBe(50); });
});
describe('mastery', () => {
  it('needs Test it on two different days', () => { const twice = passesOf([a('2027-01-04', 'fornix'), a('2027-01-04', 'fornix')]); expect(mastered(twice, 'fornix')).toBe(false); expect(tally(twice, [part('fornix')])).toEqual({ total: 1, learned: 1, mastered: 0 }); expect(mastered(passesOf([a('2027-01-04', 'fornix'), a('2027-01-05', 'fornix')]), 'fornix')).toBe(true); });
  it('comes from no other step, and not from a miss', () => expect(passesOf([a('2027-01-04', 'fornix', 'learn'), a('2027-01-05', 'fornix', 'both'), a('2027-01-06', 'fornix', 'recall', false), a('2027-01-07', 'fornix', 'test')]).size).toBe(0));
});
describe('XP', () => {
  it('counts a question once a day, at its best', () => { expect(xpOf([a(day, 'fornix', 'find', false), a(day, 'fornix', 'find'), a(day, 'fornix', 'find')], [])).toBe(XP.clean); expect(xpOf([a('2027-01-09', 'fornix', 'find'), a(day, 'fornix', 'find')], [], day)).toBe(XP.clean); });
  it('rewards mastery and one Daily 10 a day', () => { const r = { mode: 'daily' as const, unit: 'mixed', at: noon(day), day, clean: 4, total: 10 }; expect(xpOf([a('2027-01-09', 'fornix'), a(day, 'fornix')], [r, r])).toBe(2 * XP.clean + XP.mastered + XP.daily); });
});
describe('achievements', () => {
  const list = (log: Logged[], rounds: Parameters<typeof achievements>[1] = []) => Object.fromEntries(achievements(log, rounds, atlas.units, atlas.parts).map((x) => [x.id, x]));
  it('are ten, and none is there at the start', () => { const l = Object.values(list([])); expect(l).toHaveLength(10); expect(l.every((x) => x.have === 0 && x.need > 0)).toBe(true); });
  it('follow what was learned', () => {
    const nerves = basics.filter((p) => p.unit === 'cranial-nerves'); expect(nerves).toHaveLength(12);
    const l = list([...nerves.flatMap((p) => [a('2027-01-04', p.id), a('2027-02-05', p.id)]), ...[1, 2, 3].map((i) => a(`2027-01-0${i}`, 'fornix', 'recall', false)), a('2027-01-04', 'fornix'), a('2027-01-06', 'fornix')], [{ mode: 'daily', unit: 'mixed', at: 1, clean: 10, total: 10 }]);
    for (const id of ['first', 'ten', 'nerves', 'unit', 'kept', 'back', 'sheet']) expect(l[id]!.have, id).toBe(l[id]!.need); for (const id of ['purpose', 'works', 'map']) expect(l[id]!.have, id).toBe(0);
  });
});
