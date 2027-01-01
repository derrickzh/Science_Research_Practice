import { describe, expect, it } from 'vitest';
import { CARDS, poolFor, spareFor } from '../src/data/atlas';
import type { Level } from '../src/data/types';
import { makeJudge } from '../src/logic/answers';
import { alike, ask, bothStep, deckStep, matchStep, PAIRS, pickPairs, quizStep, startBoth, startDeck, startMatch, startQuiz, startTrace, traceStep, type Both, type Cards, type Question, type Quiz, type QuizAction, type Trace } from '../src/logic/functions';
import type { Action } from '../src/logic/session';
import type { Stats } from '../src/logic/rounds';
import { atlas, deep, part, seeded } from './helpers';
const cards: Cards = CARDS, judge = makeJudge(atlas.parts), pools = [1, 2, 3].map((l) => deep.filter((p) => p.level <= l && cards[p.id]!.clues));
const everywhere = atlas.units.flatMap((u) => ([1, 2, 3] as Level[]).map((l) => ({ name: `${u.id}, level ${l}`, pool: poolFor({ atlas }, u, l, 'quiz'), spare: spareFor({ atlas }, u, l) })));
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
  it.each(everywhere)('$name: every choice question has several options and only one right answer', ({ pool, spare }) => {
    for (const p of pool) for (let i = 0; i < 24; i++) {
      const q = ask(p, pool, cards, passed(i % 2), seeded(i * 131 + 7), spare); if (q.kind === 'write') continue;
      expect(q.options.length, `${p.id} ${q.kind} ${q.clue.text}`).toBe(4); expect(new Set(q.options).size).toBe(4); expect(q.options).toContain(p);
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

describe('put it together', () => {
  const run = (s: Both, ...list: QuizAction[]) => list.reduce((q, a) => bothStep(q, a, judge), s), pool = pools[0]!;
  const begin = () => startBoth(['hippocampus', 'putamen'].map((id) => ask(part(id), pool, cards, passed(3), seeded(3), [], 'what'))), type = (text: string, ms = 1): QuizAction[] => [{ do: 'text', text, ms }, { do: 'submit', ms }], pick = (partId: string, ms = 9): QuizAction => ({ do: 'pick', partId, ms });
  const other = (s: Both) => s.questions[0]!.options.find((p) => p.id !== 'hippocampus')!.id;
  it('asks for the name first, then the function, and passes only when both are right', () => {
    const named = run(begin(), ...type('hippocampus')); expect(named).toMatchObject({ at: 0, half: 'does', results: [] });
    expect(run(named, pick('hippocampus'))).toMatchObject({ at: 1, half: 'name', streak: 1, results: [{ passed: true, wrong: 0, ms: 9 }] });
  });
  it('the function cannot be answered before the name', () => { const s = begin(); expect(run(s, pick('hippocampus'), { do: 'next', ms: 1 })).toBe(s); });
  it('a wrong name is asked again, and then the part does not pass', () => expect(run(begin(), ...type('putamen'), ...type('hippocampus'), pick('hippocampus')).results).toMatchObject([{ passed: false, wrong: 1 }]));
  it('a wrong function shows the right one, waits, and does not pass', () => {
    const s = run(begin(), ...type('hippocampus')), missed = run(s, pick(other(s))); expect(missed).toMatchObject({ at: 0, picked: other(s) }); expect(run(missed, pick('hippocampus'))).toBe(missed);
    expect(run(missed, { do: 'next', ms: 20 })).toMatchObject({ at: 1, half: 'name', results: [{ passed: false, wrong: 1 }] });
  });
  it('a shown answer in either half does not pass', () => {
    expect(run(begin(), { do: 'reveal' }, { do: 'submit', ms: 1 }, pick('hippocampus')).results).toMatchObject([{ passed: false, revealed: true }]);
    expect(run(begin(), ...type('hippocampus'), { do: 'reveal' }, { do: 'next', ms: 1 }).results).toMatchObject([{ passed: false, revealed: true }]);
  });
  it('always has four functions to choose from', () => { for (const { pool, spare } of everywhere) for (const p of pool) { const q = ask(p, pool, cards, {}, seeded(5), spare, 'what'); expect(q.kind).toBe('what'); expect(q.options).toHaveLength(4); } });
});

describe('track it down', () => {
  const run = (s: Trace, ...list: Action[]) => list.reduce((q, a) => traceStep(q, a, judge), s), begin = () => startTrace(['hippocampus', 'putamen'].map((id) => ask(part(id), pools[0]!, cards, {}, seeded(3), [], 'write')));
  const click = (id: string, more: { right?: boolean; fits?: boolean } = {}): Action => ({ do: 'pick', partId: id, name: part(id).name, right: false, ms: 5, ...more }), type = (text: string): Action[] => [{ do: 'text', text, ms: 9 }, { do: 'submit', ms: 9 }], there = click('hippocampus', { right: true });
  it('asks for the place first, then the name, and passes when both are right', () => { const s = run(begin(), there); expect(s).toMatchObject({ at: 0, half: 'name', found: true, results: [] }); expect(run(s, ...type('hippocampus'))).toMatchObject({ at: 1, half: 'place', streak: 1, results: [{ passed: true, found: true, named: true, ms: 9 }] }); });
  it('cannot be named before the place is settled', () => { const s = begin(); expect(run(s, ...type('hippocampus'), { do: 'next', ms: 1 })).toBe(s); });
  it('never says the name before it is typed', () => { for (const a of [there, click('putamen'), { do: 'reveal' } as Action]) expect(run(begin(), a).note!.text.toLowerCase()).not.toContain('hippocampus'); });
  it('a wrong click lights the right place and still asks for the name, but does not pass', () => { const s = run(begin(), click('putamen')); expect(s).toMatchObject({ half: 'name', clicked: 'putamen', found: false }); expect(run(s, ...type('hippocampus')).results).toMatchObject([{ passed: false, found: false, named: true, wrong: 1 }]); });
  it('a part that also does this costs nothing', () => { const s = run(begin(), click('putamen', { fits: true })); expect(s).toMatchObject({ half: 'place', wrong: 0, streak: 0, nudge: 0 }); expect(run(s, there, ...type('hippocampus')).results[0]!.passed).toBe(true); });
  it('help in either half does not pass', () => {
    expect(run(begin(), { do: 'reveal' }, ...type('hippocampus')).results).toMatchObject([{ passed: false, revealed: true, found: false, named: true }]);
    expect(run(begin(), there, { do: 'reveal' }, { do: 'submit', ms: 9 }).results).toMatchObject([{ passed: false, revealed: true, found: true, named: false }]);
    expect(run(begin(), there, ...type('putamen'), ...type('hippocampus')).results).toMatchObject([{ passed: false, wrong: 1, found: true, named: false }]);
  });
});

describe('match', () => {
  it.each(everywhere)('$name: a board never holds two functions that could be mixed up', ({ pool, spare }) => { for (let i = 0; i < 60; i++) { const list = pickPairs(pool, cards, {}, [], seeded(i * 31 + 3), spare); expect(list.length).toBeGreaterThanOrEqual(3); for (const a of list) for (const b of list) if (a !== b) { expect(alike(cards, a.id, b.id), `${a.id} / ${b.id}`).toBe(false); expect(cards[a.id]!.clues!.role.text).not.toBe(cards[b.id]!.clues!.role.text); } } });
  it.each(everywhere)('$name: every structure comes up sooner or later', ({ pool, spare }) => { let stats: Stats = {}; for (let i = 0; i < 40; i++) for (const p of pickPairs(pool, cards, stats, [], seeded(i + 1), spare)) stats = { ...stats, [p.id]: { match: { tries: 1, passed: 1, lastPassed: true, lastAt: i } } }; expect(pool.filter((p) => !stats[p.id]).map((p) => p.id)).toEqual([]); });
  it('fills a retry up with other pairs', () => { const list = pickPairs(pools[0]!, cards, {}, [part('fornix')]); expect(list[0]!.id).toBe('fornix'); expect(list).toHaveLength(PAIRS); });
  it('a right pair leaves, a wrong one counts against both', () => {
    const [a, b, c] = [part('fornix'), part('thalamus'), part('pineal-gland')]; let s = startMatch([a!, b!, c!]);
    s = matchStep(matchStep(s, { do: 'name', partId: a!.id, ms: 1 }), { do: 'fn', partId: b!.id, ms: 2 }); expect(s.gone).toEqual([]); expect(s.note?.tone).toBe('wrong'); expect(s.name).toBeNull();
    for (const p of [a!, b!, c!]) s = matchStep(matchStep(s, { do: 'fn', partId: p.id, ms: 3 }), { do: 'name', partId: p.id, ms: 4 });
    expect(s.done).toBe(true); expect(s.results.map((r) => r.passed)).toEqual([false, false, true]);
  });
});
