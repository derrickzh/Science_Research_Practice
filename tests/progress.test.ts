import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => { const g = globalThis as Record<string, unknown>; g.matchMedia = () => ({ matches: false }); g.window = g; }); // the store looks up the preferred theme as it loads
import { nextUp, work } from '../src/data/progress';
import type { Data } from '../src/data/atlas';
import type { Answer } from '../src/data/db';
import type { Settings } from '../src/data/store';
import { makeJudge } from '../src/logic/answers';
import { addDays } from '../src/logic/days';
import { atlas } from './helpers';

const data: Data = { atlas, judge: makeJudge(atlas.parts), part: new Map(atlas.parts.map((p) => [p.id, p])), unit: new Map(atlas.units.map((u) => [u.id, u])) }, today = '2027-06-01';
const settings: Settings = { theme: 'dark', level: 1, muted: false, cardFront: 'name', setup: true, goals: [], focus: [], only: false, target: null, daily: null };
const answer = (day: string, partId: string, mode: Answer['mode'] = 'recall', k = 0): Answer => ({ partId, mode, unit: data.part.get(partId)!.unit, passed: true, clean: true, hints: 0, revealed: false, wrong: 0, ms: 8000, at: new Date(`${day}T12:00:00`).getTime() + k, day });

describe('what the home screen works from', () => {
  it('starts a new plan at the first step, with nothing due', () => { const w = work(data, { log: [], rounds: [], settings }, today); expect(w.due).toEqual([]); expect(w.percent).toBe(0); expect(nextUp(w).to).toBe('/practice/lobes-gyri/learn'); expect(w.ahead.pace).toBe(10); });
  it('puts due reviews before new steps', () => { const w = work(data, { log: [answer(addDays(today, -20), 'fornix')], rounds: [], settings }, today); expect(w.due).toHaveLength(1); expect(nextUp(w).to).toBe('/review'); });
  it('a higher level keeps what I learned and adds to the plan', () => { const log = [answer(addDays(today, -1), 'fornix'), answer(today, 'fornix')], low = work(data, { log, rounds: [], settings }, today), high = work(data, { log, rounds: [], settings: { ...settings, level: 3 } }, today), u = data.unit.get('deep-limbic')!; expect(low.of(u).mastered).toBe(1); expect(high.of(u).mastered).toBe(1); expect(high.steps.length).toBeGreaterThanOrEqual(low.steps.length); expect(high.ahead.finish! > low.ahead.finish!).toBe(true); });
  it('stays quick after a year of daily study', () => {
    const log = Array.from({ length: 365 * 60 }, (_, i) => answer(addDays(today, -365 + Math.floor(i / 60)), atlas.parts[(i * 7) % atlas.parts.length]!.id, (['recall', 'find', 'quiz', 'learn'] as const)[i % 4], i % 60));
    work(data, { log: log.slice(0, 500), rounds: [], settings }, today); const t = performance.now(); work(data, { log, rounds: [], settings: { ...settings, level: 3 } }, today); const ms = performance.now() - t; console.log(`a year of answers: ${Math.round(ms)} ms`); expect(ms).toBeLessThan(1500);
  });
});
