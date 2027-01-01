import { describe, expect, it } from 'vitest';
import { CARDS } from '../src/data/atlas';
import { makeJudge } from '../src/logic/answers';
import { ask, type QuizAction } from '../src/logic/functions';
import { mixedStep, startMixed, type Item, type Mixed } from '../src/logic/mixed';
import type { Action } from '../src/logic/session';
import { atlas, deep, part, seeded } from './helpers';

const judge = makeJudge(atlas.parts), pool = deep.filter((p) => p.level === 1 && CARDS[p.id]!.clues), fornix = part('fornix'), pons = part('pons'), thalamus = part('thalamus');
const items: Item[] = [{ part: fornix, mode: 'recall' }, { part: pons, mode: 'find' }, { part: thalamus, mode: 'quiz', question: ask(thalamus, pool, CARDS, {}, seeded(3)) }];
const run = (s: Mixed, ...acts: (Action | QuizAction)[]) => acts.reduce((q, a) => mixedStep(q, a, judge), s), begin = () => startMixed('review', items);
const name = (text: string, ms: number) => [{ do: 'text', text, ms }, { do: 'submit', ms }] as const;

describe('a round that mixes kinds of question', () => {
  it('runs each question by its own rules and keeps one score', () => {
    let s = run(begin(), { do: 'text', text: 'fornix', ms: 4000 }); if (s.at === 0) s = run(s, { do: 'submit', ms: 4000 }); expect(s.at).toBe(1); expect(s.streak).toBe(1);
    s = run(s, { do: 'pick', partId: 'pons', name: pons.name, right: true, ms: 9000 }); if (s.at === 1) s = run(s, { do: 'next', ms: 9000 }); expect(s.at).toBe(2);
    s = run(s, { do: 'pick', partId: 'thalamus', ms: 15000 } as QuizAction); if (!s.done) s = run(s, { do: 'next', ms: 15000 });
    expect(s.done).toBe(true); expect(s.results.map((r) => [r.partId, r.clean])).toEqual([['fornix', true], ['pons', true], ['thalamus', true]]); expect(s.best).toBe(3); expect(s.score).toBe(10 + 11 + 12);
    expect(s.results.map((r) => r.ms)).toEqual([4000, 5000, 6000]); // each question is timed on its own
  });
  it('does not count a shown answer, and breaks the streak', () => {
    let s = run(begin(), { do: 'reveal' }); expect(s.at).toBe(0); s = run(s, ...name('fornix', 5000)); if (s.at === 0) s = run(s, { do: 'next', ms: 5000 });
    expect(s.at).toBe(1); expect(s.results[0]).toMatchObject({ partId: 'fornix', clean: false, revealed: true }); expect(s.streak).toBe(0); expect(s.score).toBe(0);
  });
  it('is over at once with nothing to ask, and takes no more answers when it is over', () => { const s = startMixed('daily', []); expect(s.done).toBe(true); expect(run(s, { do: 'reveal' })).toBe(s); });
});
