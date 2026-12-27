import { describe, expect, it } from 'vitest';
import raw from '../content/cards/deep-limbic.json';
import { makeJudge } from '../src/logic/answers';
import { alike, ask, deckStep, matchStep, PAIRS, pickPairs, quizStep, startDeck, startMatch, startQuiz, type Cards, type Question, type Quiz, type QuizAction } from '../src/logic/functions';
import type { Stats } from '../src/logic/rounds';
import { atlas, deep, part, seeded } from './helpers';
const cards = raw as Cards, judge = makeJudge(atlas.parts), pools = [1, 2, 3].map((l) => deep.filter((p) => p.level <= l && cards[p.id]!.clues));
const passed = (n: number): Stats => Object.fromEntries(deep.map((p) => [p.id, { quiz: { tries: n, passed: n, lastPassed: true, lastAt: 1 } }]));

describe('flashcards', () => {
  const two = [part('hippocampus'), part('thalamus')];
  it('must be flipped before they can be marked', () => { const s = startDeck(two); expect(deckStep(s, { do: 'mark', known: true, ms: 1 })).toBe(s); });
  it('keep what is known apart from what is still being learned', () => {
    let s = startDeck(two); for (const known of [true, false]) s = deckStep(deckStep(s, { do: 'flip' }), { do: 'mark', known, ms: 10 });
    expect(s.done).toBe(true); expect(s.flipped).toBe(false); expect(s.results.map((r) => r.passed)).toEqual([true, false]);
  });
});

describe('function quiz', () => {
  it('starts with choosing and ends with typing', () => {
    const kinds = (n: number) => new Set(Array.from({ length: 60 }, (_, i) => ask(pools[0]![i % pools[0]!.length]!, pools[0]!, cards, passed(n), seeded(i * 97 + 1)).kind));
    expect(kinds(0)).toEqual(new Set(['what', 'which'])); expect(kinds(1)).toEqual(new Set(['which', 'write'])); expect(kinds(2)).toEqual(new Set(['write']));
  });
  it('every choice question has four options with only one right answer, at every level', () => {
    for (const pool of pools) for (const p of pool) for (let i = 0; i < 40; i++) {
      const q = ask(p, pool, cards, passed(i % 2), seeded(i * 131 + 7)); if (q.kind === 'write') continue;
      expect(q.options, p.id).toHaveLength(4); expect(new Set(q.options).size).toBe(4); expect(q.options).toContain(p);
      for (const o of q.options) if (o !== p) { expect(q.clue.fits).not.toContain(o.id); if (q.kind === 'what') expect(alike(cards, p.id, o.id)).toBe(false); }
    }
  });
  const run = (s: Quiz, ...list: QuizAction[]) => list.reduce((q, a) => quizStep(q, a, judge), s);
  const question = (id: string, kind: Question['kind'], harm = false): Question => ({ part: part(id), kind, clue: harm ? cards[id]!.clues!.harm! : cards[id]!.clues!.role, options: kind === 'write' ? [] : [part(id), part('thalamus'), part('pineal-gland'), part('optic-chiasm')] });
  const two = (id: string, kind: Question['kind'], harm = false) => startQuiz([question(id, kind, harm), question('putamen', 'which')]);
  it('a right choice goes on at once', () => { const s = run(two('hippocampus', 'which'), { do: 'pick', partId: 'hippocampus', ms: 5 }); expect(s.at).toBe(1); expect(s.score).toBe(10); expect(s.results[0]).toMatchObject({ passed: true, ms: 5 }); });
  it('a wrong choice says what was picked, waits, and counts as not known', () => { const s = run(two('hippocampus', 'which'), { do: 'pick', partId: 'thalamus', ms: 5 }); expect(s.at).toBe(0); expect(s.note?.text).toBe('Not the thalamus. This is the hippocampus.'); expect(run(s, { do: 'pick', partId: 'hippocampus', ms: 6 })).toBe(s); expect(run(s, { do: 'next', ms: 9 }).results[0]).toMatchObject({ passed: false, wrong: 1 }); });
  it('a typed name goes on without Enter, and a common name counts', () => expect(run(two('amygdaloid-body', 'write'), { do: 'text', text: 'amygdala', ms: 1 }, { do: 'submit', ms: 1 }).results[0]!.passed).toBe(true));
  it('another structure that fits the clue is not a mistake', () => { const s = run(two('hippocampus', 'write', true), { do: 'text', text: 'fornix', ms: 1 }, { do: 'submit', ms: 1 }); expect(s.wrong).toBe(0); expect(s.note?.text).toContain('fits too'); });
  it('a wrong name or a shown answer counts as not known', () => {
    const wrong = run(two('hippocampus', 'write'), { do: 'text', text: 'putamen', ms: 1 }, { do: 'submit', ms: 1 }, { do: 'text', text: 'hippocampus', ms: 2 }); expect(wrong.results[0]!.passed).toBe(false);
    expect(run(two('hippocampus', 'write'), { do: 'reveal' }, { do: 'submit', ms: 1 }).results[0]).toMatchObject({ passed: false, revealed: true });
  });
});

describe('match', () => {
  it('never puts two functions side by side that could be mixed up', () => { for (const pool of pools) for (let i = 0; i < 200; i++) { const list = pickPairs(pool, cards, {}, [], seeded(i * 31 + 3)); expect(list).toHaveLength(PAIRS); for (const a of list) for (const b of list) if (a !== b) expect(alike(cards, a.id, b.id)).toBe(false); } });
  it('brings in every structure sooner or later', () => { for (const pool of pools) { let stats: Stats = {}; for (let i = 0; i < 12; i++) for (const p of pickPairs(pool, cards, stats, [], seeded(i + 1))) stats = { ...stats, [p.id]: { match: { tries: 1, passed: 1, lastPassed: true, lastAt: i } } }; expect(pool.filter((p) => !stats[p.id])).toEqual([]); } });
  it('fills a retry up with other pairs', () => { const list = pickPairs(pools[0]!, cards, {}, [part('fornix')]); expect(list[0]!.id).toBe('fornix'); expect(list).toHaveLength(PAIRS); });
  it('a right pair leaves, a wrong one counts against both', () => {
    const [a, b, c] = [part('fornix'), part('thalamus'), part('pineal-gland')]; let s = startMatch([a!, b!, c!]);
    s = matchStep(matchStep(s, { do: 'name', partId: a!.id, ms: 1 }), { do: 'fn', partId: b!.id, ms: 2 }); expect(s.gone).toEqual([]); expect(s.note?.tone).toBe('wrong'); expect(s.name).toBeNull();
    for (const p of [a!, b!, c!]) s = matchStep(matchStep(s, { do: 'fn', partId: p.id, ms: 3 }), { do: 'name', partId: p.id, ms: 4 });
    expect(s.done).toBe(true); expect(s.results.map((r) => r.passed)).toEqual([false, false, true]);
  });
});
