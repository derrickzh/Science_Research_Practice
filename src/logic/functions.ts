// Learning what each structure does: flashcards, function quiz, match, and the two steps that join function with name and place. Pure state machines, like session.ts.
import type { Card, Clue, Part } from '../data/types';
import type { Judge } from './answers';
import { shuffle, type Stats } from './rounds';
import { lower, points, type Action, type Note, type Result } from './session';

export type Cards = Record<string, Card>;
interface Base { parts: Part[]; at: number; results: Result[]; score: number; streak: number; best: number; startedMs: number; done: boolean; note: Note | null; nudge: number }
const base = (parts: Part[]): Base => ({ parts, at: 0, results: [], score: 0, streak: 0, best: 0, startedMs: 0, done: parts.length === 0, note: null, nudge: 0 });
const right = (text: string): Note => ({ tone: 'right', text }), wrongNote = (text: string): Note => ({ tone: 'wrong', text });

/** Books one answer. `known` means it was right the first time, without help. */
function record<S extends Base>(s: S, part: Part, known: boolean, ms: number, more: Partial<Result> = {}): S {
  const streak = known ? s.streak + 1 : 0, at = s.at + 1, done = at >= s.parts.length;
  const result: Result = { partId: part.id, passed: known, clean: known, hints: 0, revealed: false, wrong: known ? 0 : 1, ms: Math.max(0, ms - s.startedMs), ...more };
  return { ...s, at: done ? s.at : at, done, results: [...s.results, result], score: s.score + (known ? points(streak) : 0), streak, best: Math.max(s.best, streak), startedMs: ms };
}

/** Two structures whose functions are too alike to stand side by side as different answers. */
export const alike = (cards: Cards, a: string, b: string) => !!(cards[a]?.clues?.role.fits.includes(b) || cards[b]?.clues?.role.fits.includes(a));

// ---------- flashcards ----------
export interface Deck extends Base { mode: 'cards'; flipped: boolean }
export type DeckAction = { do: 'flip' } | { do: 'mark'; known: boolean; ms: number };
export const startDeck = (parts: Part[]): Deck => ({ ...base(parts), mode: 'cards', flipped: false });
export function deckStep(s: Deck, a: DeckAction): Deck {
  if (s.done) return s;
  if (a.do === 'flip') return { ...s, flipped: !s.flipped };
  return s.flipped ? { ...record(s, s.parts[s.at]!, a.known, a.ms), flipped: false } : s; // look at the back before judging yourself
}

// ---------- function quiz ----------
export type Kind = 'what' | 'which' | 'write'; // name → function, function → name, function → type the name
export interface Question { part: Part; kind: Kind; clue: Clue; options: Part[] }
export interface Quiz extends Base { mode: 'quiz'; questions: Question[]; picked: string | null; text: string; revealed: boolean; wrong: number; lit: boolean } // lit: several structures fit, so the one that is meant is shown on the model
export type QuizAction = { do: 'pick'; partId: string; ms: number } | { do: 'text'; text: string; ms: number } | { do: 'submit'; ms: number } | { do: 'reveal' } | { do: 'next'; ms: number };

/** Choosing comes first. Once a structure has been answered right, it moves on to harder kinds, up to typing the name from memory. A small pool borrows wrong options from `spare`. */
export function ask(part: Part, pool: Part[], cards: Cards, stats: Stats, random = Math.random, spare: Part[] = [], only?: Kind): Question {
  const passed = stats[part.id]?.quiz?.passed ?? 0, { role, harm } = cards[part.id]!.clues!, coin = random() < 0.5;
  const kind: Kind = only ?? (passed === 0 ? (coin ? 'what' : 'which') : passed === 1 ? (coin ? 'which' : 'write') : 'write');
  const clue = kind !== 'what' && passed > 0 && harm && random() < 0.5 ? harm : role;
  if (kind === 'write') return { part, kind, clue, options: [] };
  const fair = (list: Part[]) => shuffle(list.filter((p) => p.id !== part.id && !clue.fits.includes(p.id) && !(kind === 'what' && alike(cards, part.id, p.id))), random), others = [...fair(pool), ...fair(spare)], picked: Part[] = [];
  for (const p of others) if (picked.length < 3 && (kind === 'which' || !picked.some((q) => cards[p.id]!.clues!.role.text === cards[q.id]!.clues!.role.text))) picked.push(p);
  return { part, kind, clue, options: shuffle([part, ...picked], random) };
}
export const startQuiz = (questions: Question[]): Quiz => ({ ...base(questions.map((q) => q.part)), mode: 'quiz', questions, picked: null, text: '', revealed: false, wrong: 0, lit: false });

export function quizStep(s: Quiz, a: QuizAction, judge: Judge): Quiz {
  if (s.done) return s;
  const q = s.questions[s.at]!, open = s.picked === null && !s.revealed;
  const go = (known: boolean, ms: number, note: Note | null): Quiz => ({ ...record(s, q.part, known, ms, { revealed: s.revealed, wrong: s.wrong }), picked: null, text: '', revealed: false, wrong: 0, lit: false, note });
  const named = (ms: number, typed: string) => go(!s.revealed && s.wrong === 0, ms, s.revealed ? null : right(typed));
  switch (a.do) {
    case 'pick': {
      if (!open || q.kind === 'write') return s;
      if (a.partId === q.part.id) return go(true, a.ms, right(q.part.name));
      const other = q.options.find((p) => p.id === a.partId); if (!other) return s;
      return { ...s, picked: a.partId, wrong: 1, streak: 0, nudge: s.nudge + 1, note: wrongNote(q.kind === 'what' ? `That is what the ${lower(other.name)} does.` : `Not the ${lower(other.name)}. This is the ${lower(q.part.name)}.`) };
    }
    case 'text':
      if (q.kind !== 'write') return s;
      if (judge.complete(a.text, q.part)) return named(a.ms, q.part.name);
      return { ...s, text: a.text, note: s.note?.tone === 'right' || !a.text ? s.note : null };
    case 'submit': {
      if (!open && !s.text.trim()) return go(false, a.ms, null);
      if (q.kind !== 'write' || !s.text.trim()) return s;
      const v = judge.judge(s.text, q.part), nudge = s.nudge + 1;
      if (v.kind === 'right') return named(a.ms, v.typo ? `${v.spelling} (you typed “${s.text.trim()}”)` : q.part.name);
      if (s.revealed) return { ...s, nudge };
      if (v.kind === 'near') return { ...s, nudge, note: { tone: 'info', text: 'Nearly. Check the spelling.' } };
      if (v.kind === 'other' && q.clue.fits.includes(v.part.id)) return { ...s, text: '', lit: true, note: { tone: 'info', text: `The ${lower(v.part.name)} fits too. The one meant here is now lit.` } };
      return { ...s, text: '', nudge, wrong: s.wrong + 1, streak: 0, note: wrongNote(v.kind === 'other' ? `Not the ${lower(v.part.name)}. Try again.` : 'Not that one. Try again, or show the answer.') };
    }
    case 'reveal': return open ? { ...s, revealed: true, streak: 0, text: '', note: null } : s;
    case 'next': return open ? s : go(false, a.ms, null);
  }
}

// ---------- match ----------
export const PAIRS = 6;
export interface Match extends Base { mode: 'match'; names: Part[]; functions: Part[]; name: string | null; fn: string | null; gone: string[]; missed: string[] }
export type MatchAction = { do: 'name' | 'fn'; partId: string; ms: number };

/** Up to six structures whose functions cannot be mixed up. The ones in `first` go in before the rest. */
export function pickPairs(pool: Part[], cards: Cards, stats: Stats, first: Part[] = [], random = Math.random, spare: Part[] = []): Part[] {
  const known = (p: Part) => Number((stats[p.id]?.match?.passed ?? 0) > 0), last = (p: Part) => stats[p.id]?.match?.lastAt ?? 0, out: Part[] = [];
  for (const p of [...first, ...shuffle(pool, random).sort((a, b) => known(a) - known(b) || last(a) - last(b)), ...shuffle(spare, random)]) if (out.length < PAIRS && !out.includes(p) && !out.some((q) => alike(cards, p.id, q.id))) out.push(p);
  return out;
}
export const startMatch = (parts: Part[], random = Math.random): Match => ({ ...base(parts), mode: 'match', names: shuffle(parts, random), functions: shuffle(parts, random), name: null, fn: null, gone: [], missed: [] });
export function matchStep(s: Match, a: MatchAction): Match {
  if (s.done || s.gone.includes(a.partId)) return s;
  const next = { ...s, [a.do]: s[a.do] === a.partId ? null : a.partId } as Match, { name, fn } = next;
  if (!name || !fn) return { ...next, note: null };
  const part = s.parts.find((p) => p.id === name)!;
  if (name !== fn) return { ...next, name: null, fn: null, missed: [...new Set([...s.missed, name, fn])], streak: 0, nudge: s.nudge + 1, note: wrongNote(`Not a pair. That is not what the ${lower(part.name)} does.`) };
  return { ...record(next, part, !s.missed.includes(name), a.ms), name: null, fn: null, gone: [...s.gone, name], note: right(part.name) };
}

// ---------- put it together ----------
/** Two halves per structure: name it from the lit place, then choose what it does. It passes only when both were right the first time. */
export interface Both extends Base { mode: 'both'; questions: Question[]; half: 'name' | 'does'; helped: boolean; named: boolean; wrong: number; text: string; revealed: boolean; picked: string | null } // named: the first half went right, without help. revealed: the answer to this half is on screen; helped: an answer was shown in either half
export const startBoth = (questions: Question[]): Both => ({ ...base(questions.map((q) => q.part)), mode: 'both', questions, half: 'name', helped: false, named: false, wrong: 0, text: '', revealed: false, picked: null });
export function bothStep(s: Both, a: QuizAction, judge: Judge): Both {
  if (s.done) return s;
  const q = s.questions[s.at]!, name = s.half === 'name', open = s.picked === null && !s.revealed;
  const onward = (note: Note | null): Both => ({ ...s, half: 'does', named: !s.helped && s.wrong === 0, text: '', revealed: false, note });
  const go = (ms: number, note: Note | null): Both => ({ ...record(s, q.part, !s.helped && s.wrong === 0, ms, { revealed: s.helped, wrong: s.wrong, named: s.named, told: !s.revealed && s.picked === null }), half: 'name', helped: false, named: false, wrong: 0, text: '', revealed: false, picked: null, note });
  const slip = (text: string): Both => ({ ...s, text: '', wrong: s.wrong + 1, streak: 0, nudge: s.nudge + 1, note: wrongNote(text) });
  switch (a.do) {
    case 'text':
      if (!name) return s;
      if (judge.complete(a.text, q.part)) return onward(s.revealed ? null : right('Right. Now its function.'));
      return { ...s, text: a.text, note: s.note?.tone === 'right' || !a.text ? s.note : null };
    case 'submit': {
      if (!name) return s;
      if (!s.text.trim()) return s.revealed ? onward(null) : s;
      const v = judge.judge(s.text, q.part);
      if (v.kind === 'right') return onward(right(v.typo ? `Right, but it is spelled ${v.spelling}.` : 'Right. Now its function.'));
      if (s.revealed) return { ...s, nudge: s.nudge + 1 };
      if (v.kind === 'near') return { ...s, nudge: s.nudge + 1, note: { tone: 'info', text: 'Nearly. Check the spelling.' } };
      return slip(v.kind === 'other' ? `This is not the ${lower(v.part.name)}. Try again.` : 'Not that one. Try again, or show the answer.');
    }
    case 'pick': {
      if (name || !open) return s;
      const other = q.options.find((p) => p.id === a.partId); if (!other) return s;
      return other === q.part ? go(a.ms, right(q.part.name)) : { ...slip(`That is what the ${lower(other.name)} does.`), picked: other.id };
    }
    case 'reveal': return open ? { ...s, revealed: true, helped: true, streak: 0, text: '', note: null } : s;
    case 'next': return name || open ? s : go(a.ms, null);
  }
}

// ---------- track it down ----------
/** From the function to the place, and from the place to the name. It passes only when both were right the first time. */
export interface Trace extends Base { mode: 'trace'; questions: Question[]; half: 'place' | 'name'; found: boolean; clicked: string | null; wrong: number; text: string; revealed: boolean } // found: the first click was right. clicked: the wrong structure that was clicked. revealed: the name is on screen
export const startTrace = (questions: Question[]): Trace => ({ ...base(questions.map((q) => q.part)), mode: 'trace', questions, half: 'place', found: false, clicked: null, wrong: 0, text: '', revealed: false });
export function traceStep(s: Trace, a: Action | QuizAction, judge: Judge): Trace {
  if (s.done) return s;
  const { part } = s.questions[s.at]!, place = s.half === 'place';
  const go = (ms: number, note: Note | null): Trace => { const named = !s.revealed && s.wrong === (s.clicked ? 1 : 0); return { ...record(s, part, s.found && named, ms, { revealed: s.revealed || (!s.found && !s.clicked), wrong: s.wrong, found: s.found, named }), half: 'place', found: false, clicked: null, wrong: 0, text: '', revealed: false, note }; };
  const slip = (text: string): Trace => ({ ...s, text: '', wrong: s.wrong + 1, streak: 0, nudge: s.nudge + 1, note: wrongNote(text) });
  switch (a.do) {
    case 'pick': {
      if (!place || !('right' in a)) return s;
      if (a.right) return { ...s, half: 'name', found: true, note: right('That is the place. Now name it.') };
      if (!a.partId) return s;
      if (a.fits) return { ...s, note: { tone: 'info', text: `The ${lower(a.name)} fits too, but another part is meant. Keep looking.` } };
      return { ...slip(`You clicked the ${lower(a.name)}. The right part is lit now. Name it.`), half: 'name', clicked: a.partId };
    }
    case 'reveal':
      if (place) return { ...s, half: 'name', streak: 0, note: { tone: 'info', text: 'Here it is. Now name it.' } };
      return s.revealed ? s : { ...s, revealed: true, streak: 0, text: '', note: null };
    case 'text':
      if (place) return s;
      if (judge.complete(a.text, part)) return go(a.ms, s.revealed ? null : right(part.name));
      return { ...s, text: a.text, note: s.note?.tone === 'right' ? s.note : a.text ? null : s.note };
    case 'submit': {
      if (place) return s;
      if (!s.text.trim()) return s.revealed ? go(a.ms, null) : s;
      const v = judge.judge(s.text, part);
      if (v.kind === 'right') return go(a.ms, right(v.typo ? `${v.spelling} (you typed “${s.text.trim()}”)` : part.name));
      if (s.revealed) return { ...s, nudge: s.nudge + 1 };
      if (v.kind === 'near') return { ...s, nudge: s.nudge + 1, note: { tone: 'info', text: 'Nearly. Check the spelling.' } };
      return slip(v.kind === 'other' ? `This is not the ${lower(v.part.name)}. Try again.` : 'Not that one. Try again, or show the answer.');
    }
    case 'next': return s;
  }
}
