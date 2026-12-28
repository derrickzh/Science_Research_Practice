// Learning what each structure does: flashcards, function quiz and match. Pure state machines, like session.ts.
import type { Card, Clue, Part } from '../data/types';
import type { Judge } from './answers';
import { shuffle, type Stats } from './rounds';
import { lower, points, type Note, type Result } from './session';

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
export function ask(part: Part, pool: Part[], cards: Cards, stats: Stats, random = Math.random, spare: Part[] = []): Question {
  const passed = stats[part.id]?.quiz?.passed ?? 0, { role, harm } = cards[part.id]!.clues!, coin = random() < 0.5;
  const kind: Kind = passed === 0 ? (coin ? 'what' : 'which') : passed === 1 ? (coin ? 'which' : 'write') : 'write';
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
