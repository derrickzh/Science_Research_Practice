import { describe, expect, it } from 'vitest';
import { makeJudge } from '../src/logic/answers';
import { learnStep, startLearn, TRIES, type Learn, type LearnAction } from '../src/logic/learn';
import { atlas, deep, seeded } from './helpers';
const judge = makeJudge(atlas.parts), seven = deep.filter((p) => p.level === 1).slice(0, 7);
const run = (s: Learn, ...list: LearnAction[]) => list.reduce((q, a) => learnStep(q, a, judge), s);
const go: LearnAction = { do: 'submit', ms: 1 }, name = (s: Learn): LearnAction[] => [{ do: 'text', text: s.part.name, ms: 1 }];
const begin = (seed = 1, met = () => false) => startLearn(seven, met, seeded(seed));
/** Plays to the end. `know` says whether I can name what is lit. */
function play(s: Learn, know: (s: Learn) => boolean) {
  const log: Learn[] = [s];
  for (let i = 0; !s.done; i++) { if (i > 200) throw new Error('never ends'); const turn = s.seen.length; s = s.kind === 'try' ? run(s, { do: 'reveal' }, go) : know(s) ? run(s, ...name(s)) : run(s, { do: 'reveal' }, go); if (!s.done && s.seen.length === turn) s = run(s, go); log.push(s); }
  return { s, log };
}

describe('Learn it', () => {
  it('asks about every new part once before showing it, and passes the ones I did not know when they are named later', () => {
    for (let seed = 1; seed < 40; seed++) {
      const { s, log } = play(begin(seed), () => true), turns = log.slice(0, -1);
      expect(turns.filter((t) => t.kind === 'try').map((t) => t.part)).toEqual(seven); expect(s.results).toHaveLength(7); expect(s.results.every((r) => r.passed && r.clean)).toBe(true);
      for (const p of seven) { const at = turns.flatMap((t, i) => (t.part === p ? [i] : [])); expect(at).toHaveLength(2); }
    }
  });
  it('puts something in between meeting a part and asking for it', () => { for (let seed = 1; seed < 40; seed++) { const seen = play(begin(seed), () => true).s.seen; seen.forEach((id, i) => expect(seen[i + 1]).not.toBe(id)); } });
  it('does not ask in the order the parts were met', () => { const orders = new Set(Array.from({ length: 20 }, (_, i) => play(begin(i + 1), () => true).s.results.map((r) => r.partId).join())); expect(orders.size).toBeGreaterThan(5); });
  it('never shows a name before I have had a try', () => { for (const met of [() => false, () => true]) for (let seed = 1; seed < 20; seed++) for (const t of play(begin(seed, met), () => true).log) expect(t.done || !t.shown).toBe(true); });
  it('a part I can already name passes on the first look', () => { let s = begin(); while (!s.done) { expect(s.kind).toBe('try'); s = run(s, ...name(s)); if (!s.done && s.text) s = run(s, go); } expect(s.results).toHaveLength(7); expect(s.results.every((r) => r.passed && r.clean)).toBe(true); });
  it('a first guess is free: a wrong one shows the name and costs nothing', () => { const s = begin(), guess = run(s, { do: 'text', text: 'zebra', ms: 0 }, go); expect(guess).toMatchObject({ shown: true, misses: {}, nudge: 0, results: [], note: { tone: 'info' } }); const next = run(guess, go); expect(next.pending).toEqual([s.part]); expect(next.part).not.toBe(s.part); });
  it('counts misses from the start for parts I have met before', () => expect(begin(3, () => true).kind).toBe('ask'));
  it('typing the name while it is on screen passes nothing', () => { const s = begin(), t = run(s, { do: 'reveal' }, ...name(s)); expect(t.results).toHaveLength(0); });
  it('a miss shows the answer, breaks the streak and brings the part back later', () => {
    let s = begin(5); while (s.kind === 'try') s = run(s, { do: 'reveal' }, go); const missed = s.part; s = run(s, { do: 'reveal' }); expect(s.shown).toBe(true); s = run(s, go); expect(s.part).not.toBe(missed);
    s = play(s, () => true).s; expect(s.results.find((r) => r.partId === missed.id)).toMatchObject({ passed: true, clean: false, revealed: true }); expect(s.results.filter((r) => r.partId === missed.id)).toHaveLength(1);
  });
  it('a wrong name is a miss, a near spelling is not', () => {
    let s = begin(5); while (s.kind === 'try') s = run(s, { do: 'reveal' }, go); const other = seven.find((p) => p !== s.part)!;
    expect(run(s, { do: 'text', text: other.name.slice(0, -1), ms: 0 }, { do: 'text', text: 'zebra', ms: 0 }, go)).toMatchObject({ shown: true, nudge: 1 });
    const long = { ...s, part: deep.find((p) => p.id === 'hippocampus')! }; const near = run(long, { do: 'text', text: 'hipocampis', ms: 0 }, go); expect(near.shown).toBe(false); expect(near.misses).toEqual({});
  });
  it(`gives up on a part after ${TRIES} misses, without passing it, so a round always ends`, () => { const { s } = play(begin(7), () => false); expect(s.results).toHaveLength(7); expect(s.results.every((r) => !r.passed && r.wrong === TRIES)).toBe(true); });
  it('an answer read off the screen a moment ago does not pass', () => { let s = startLearn(seven.slice(0, 1), () => true); s = run(s, { do: 'reveal' }, go); s = run(s, ...name(s)); expect(s.done).toBe(true); expect(s.results[0]!.passed).toBe(false); });
  it('a missed last part comes back only after another one', () => { for (let seed = 1; seed < 30; seed++) { const { s } = play(begin(seed), (q) => q.extra || q.results.length < 6 || (q.misses[q.part.id] ?? 0) > 0); expect(s.results).toHaveLength(7); expect(s.results.at(-1)).toMatchObject({ passed: true, clean: false }); } });
});
