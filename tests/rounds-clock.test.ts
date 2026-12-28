import { describe, expect, it } from 'vitest';
import { ActiveClock } from '../src/logic/clock';
import { passedIn, pickRound, type Stats } from '../src/logic/rounds';
import { deep, seeded } from './helpers';
const pass = (ids: string[], ok = true, at = 1): Stats => Object.fromEntries(ids.map((id) => [id, { recall: { tries: 1, passed: ok ? 1 : 0, lastPassed: ok, lastAt: at } }]));

describe('rounds', () => {
  it('have 7 to 12 different parts, whatever has been learned', () => {
    for (const level of [1, 2, 3]) for (let known = 0; known <= 30; known++) { const pool = deep.filter((p) => p.level <= level), r = pickRound(pool, pass(pool.slice(0, known).map((p) => p.id)), 'recall', seeded(known + 1)); expect(r.length).toBeGreaterThanOrEqual(7); expect(r.length).toBeLessThanOrEqual(12); expect(new Set(r).size).toBe(r.length); }
  });
  it('bring every part up before repeating one', () => { let stats: Stats = {}, rounds = 0; while (passedIn(deep, stats, 'recall') < deep.length) { stats = { ...stats, ...pass(pickRound(deep, stats, 'recall', seeded(++rounds)).map((p) => p.id), true, rounds) }; expect(rounds).toBeLessThan(5); } expect(rounds).toBe(3); });
  it('are shorter when parts are met for the first time', () => { for (const level of [1, 2, 3]) expect(pickRound(deep.filter((p) => p.level <= level), {}, 'learn', seeded(2))).toHaveLength(7); });
  it('start with the basics', () => expect(pickRound(deep, {}, 'recall', seeded(3)).every((p) => p.level === 1)).toBe(true));
});
describe('active time', () => {
  it('stops 60 seconds after the last input', () => { const c = new ActiveClock(); c.input(0); c.input(30_000); expect(c.read(500_000)).toBe(90_000); expect(c.running(500_000)).toBe(false); });
  it('starts again with the next input, without counting the gap', () => { const c = new ActiveClock(); c.input(0); c.input(300_000); expect(c.read(310_000)).toBe(70_000); });
  it('does not run while the page is hidden', () => { const c = new ActiveClock(); c.input(0); c.hide(5_000); expect(c.read(50_000)).toBe(5_000); });
  it('never goes down when the computer clock is set back', () => { const c = new ActiveClock(); c.input(10_000); c.input(20_000); const t = c.read(20_000); c.input(1_000); expect(c.read(2_000)).toBe(t + 1_000); });
});
