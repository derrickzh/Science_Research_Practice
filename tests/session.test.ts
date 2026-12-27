import { describe, expect, it } from 'vitest';
import { makeJudge } from '../src/logic/answers';
import { given, start, step, summary, type Action, type Session } from '../src/logic/session';
import { atlas, deep, part } from './helpers';
const judge = makeJudge(atlas.parts);
const run = (s: Session, ...list: Action[]) => list.reduce((q, a) => step(q, a, judge), s);
const type = (s: Session, text: string, ms = 0) => { for (const c of text) s = run(s, { do: 'text', text: s.text + c, ms }); return s; };
const two = [part('hippocampus'), part('amygdaloid-body')];

describe('Fill it in', () => {
  const shown = (name: string) => [...name].map((c, i) => (given(name, i) ? c : '_')).join('');
  it('gives the first letter of every word', () => { expect(shown('Nucleus accumbens')).toBe('N______ a________'); expect(shown('Hippocampus')).toBe('H__________'); });
  it('moves on by itself when the name is finished', () => { const s = type(start('type', two), 'hippocampus', 900); expect(s.at).toBe(1); expect(s.results[0]).toMatchObject({ clean: true, passed: true, ms: 900 }); });
  it('the given letters and the spaces can be skipped or typed', () => { for (const t of ['orpusallosum', 'corpus callosum', 'corpuscallosum', 'orpus allosum']) expect(type(start('type', [part('corpus-callosum'), two[0]!]), t).at, t).toBe(1); });
  it('does not move past a wrong letter, and counts it', () => { const s = type(start('type', two), 'hxi'); expect(s.text).toBe('Hi'); expect(s.slips).toBe(1); });
  it('one slip is forgiven, two are not', () => { expect(type(start('type', two), 'hxippocampus').results[0]!.passed).toBe(true); expect(type(start('type', two), 'hxixppocampus').results[0]!.passed).toBe(false); });
  it('switches to a synonym when that is what is being typed', () => { const s = type(start('type', [two[1]!, two[0]!]), 'amygdala'); expect(s.at).toBe(1); });
  it('a wrong letter cannot finish the name through an abbreviation', () => { const s = type(start('type', [part('anterior-commissure'), two[0]!]), 'ac'); expect(s.at).toBe(0); expect(s.slips).toBe(1); });
  it('a hint fills one letter and counts as not known', () => { let s = run(start('type', two), { do: 'hint', ms: 0 }); expect(s.text).toBe('Hi'); s = type(s, 'ppocampus'); expect(s.results[0]).toMatchObject({ passed: false, hints: 1 }); });
  it('hints alone can finish a name of several words', () => { let s = start('type', [part('white-matter-of-telencephalon'), two[0]!]); for (let i = 0; i < 40 && s.at === 0; i++) s = run(s, { do: 'hint', ms: 0 }); expect(s.at).toBe(1); });
  it('a shown answer counts as not known, and Enter goes on', () => { const s = run(type(start('type', two), 'hip'), { do: 'reveal' }, { do: 'submit', ms: 1 }); expect(s.at).toBe(1); expect(s.results[0]).toMatchObject({ passed: false, revealed: true }); });
  it('ends after the last part', () => { const s = type(type(start('type', two), 'hippocampus'), 'amygdaloid body'); expect(s.done).toBe(true); expect(summary(s)).toMatchObject({ accuracy: 100, total: 2 }); });
  it('every name in the unit can be filled in', () => { for (const p of deep) expect(type(start('type', [p, two[0]!]), p.name).at, p.name).toBe(1); });
});
describe('Test it', () => {
  it('right answer: no Enter needed', () => { const s = run(start('test', two), { do: 'text', text: 'hippocampus', ms: 5 }); expect(s.at).toBe(1); expect(s.score).toBe(10); });
  it('a hint counts as not known', () => { const s = run(start('test', two), { do: 'hint', ms: 0 }, { do: 'text', text: 'hippocampus', ms: 5 }); expect(s.results[0]).toMatchObject({ clean: false, passed: false, hints: 1 }); });
  it('a shown answer counts as not known, and Enter goes on', () => { const s = run(start('test', two), { do: 'reveal' }, { do: 'submit', ms: 1 }); expect(s.at).toBe(1); expect(s.results[0]).toMatchObject({ passed: false, revealed: true }); expect(s.score).toBe(0); });
  it('a wrong name breaks the streak and lets me try again', () => { const s = run(start('test', two), { do: 'text', text: 'putamen', ms: 0 }, { do: 'submit', ms: 0 }); expect(s.at).toBe(0); expect(s.note?.text).toContain('not the putamen'); expect(run(s, { do: 'text', text: 'hippocampus', ms: 0 }).results[0]!.clean).toBe(false); });
  it('a typo is accepted and the right spelling is shown', () => { const s = run(start('test', two), { do: 'text', text: 'hipocampus', ms: 0 }, { do: 'submit', ms: 0 }); expect(s.at).toBe(1); expect(s.note?.text).toContain('Hippocampus'); });
  it('a rejected spelling does not cost anything', () => { const s = run(start('test', two), { do: 'text', text: 'hipocampis', ms: 0 }, { do: 'submit', ms: 0 }); expect(s.wrong).toBe(0); expect(s.text).toBe('hipocampis'); });
  it('taking every hint is the same as showing the answer', () => { let s = start('test', two); for (let i = 0; i < 10; i++) s = run(s, { do: 'hint', ms: 0 }); expect(s.revealed).toBe(true); });
});
describe('Find it', () => {
  const pick = (partId: string, right: boolean): Action => ({ do: 'pick', partId, name: part(partId).name, right, ms: 10 });
  it('right click goes on', () => expect(run(start('find', two), pick('hippocampus', true)).at).toBe(1));
  it('wrong click names it, then waits', () => { const s = run(start('find', two), pick('putamen', false)); expect(s.at).toBe(0); expect(s.note?.text).toBe('You clicked the putamen. This is the hippocampus.'); const n = run(s, { do: 'next', ms: 20 }); expect(n.at).toBe(1); expect(n.results[0]!.passed).toBe(false); });
  it('clicking empty space does nothing', () => { const s = start('find', two); expect(run(s, { do: 'pick', partId: null, name: '', right: false, ms: 0 })).toBe(s); });
});
