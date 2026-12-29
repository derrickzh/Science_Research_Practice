// Learn it: every part is asked before its name is ever shown. The ones I do not know yet are shown, then asked again once others have come in between. A pure state machine, like session.ts.
import type { Part } from '../data/types';
import type { Judge } from './answers';
import { lower, points, type Note, type Result } from './session';

export interface Learn {
  mode: 'learn'; parts: Part[]; at: number; results: Result[]; score: number; streak: number; best: number; startedMs: number; done: boolean; note: Note | null; nudge: number;
  fresh: Part[]; pending: Part[];       // never asked yet · asked, and still to be named
  part: Part; kind: 'try' | 'ask';      // on screen now. try: the first look at a new part, where a guess is free
  extra: boolean;                       // a finished part asked again, only to put something between two looks at a missed one
  shown: boolean;                       // the answer is on screen
  text: string; misses: Record<string, number>; seen: string[]; seed: number;
}
export type LearnAction = { do: 'text'; text: string; ms: number } | { do: 'submit'; ms: number } | { do: 'reveal' };

/** How many parts I did not know wait to be named at a time, and how often a part is asked before it is left for another round. */
export const HOLD = 3, TRIES = 3;
const right = (text: string): Note => ({ tone: 'right', text });

/** Parts in `met` have been through a round before, so a miss counts from the start. */
export function startLearn(parts: Part[], met: (p: Part) => boolean, random = Math.random): Learn {
  const s: Learn = { mode: 'learn', parts, at: 0, results: [], score: 0, streak: 0, best: 0, startedMs: 0, done: !parts.length, note: null, nudge: 0, fresh: parts.filter((p) => !met(p)), pending: parts.filter(met), part: parts[0]!, kind: 'ask', extra: false, shown: false, text: '', misses: {}, seen: [], seed: Math.floor(random() * 2 ** 31) };
  return s.done ? s : advance(s);
}

/** Picks what comes next. The order cannot be guessed, and a name that was just on screen is not asked for right away. */
function advance(s: Learn): Learn {
  const next = { ...s, text: '', shown: false, extra: false }, show = (part: Part, kind: Learn['kind'], extra = false): Learn => ({ ...next, part, kind, extra, seen: [...s.seen, part.id] });
  if (s.results.length >= s.parts.length) return { ...next, done: true };
  if (s.fresh.length && s.pending.length < HOLD) return { ...show(s.fresh[0]!, 'try'), fresh: s.fresh.slice(1) };
  next.seed = (s.seed * 1103515245 + 12345) % 2 ** 31; const any = (list: Part[]) => list[Math.floor((next.seed / 2 ** 31) * list.length)]!;
  const last = s.seen.at(-1), recent = s.seen.slice(-2), rested = s.pending.filter((p) => !recent.includes(p.id)), other = s.pending.filter((p) => p.id !== last), finished = s.parts.filter((p) => p.id !== last && s.results.some((r) => r.partId === p.id && r.passed));
  if (rested.length) return show(any(rested), 'ask');
  if (other.length) return show(any(other), 'ask');
  return finished.length ? show(any(finished), 'ask', true) : show(s.pending[0]!, 'ask');
}

function book(s: Learn, passed: boolean, ms: number): Learn {
  const misses = s.misses[s.part.id] ?? 0, clean = passed && misses === 0, streak = clean ? s.streak + 1 : s.streak;
  const result: Result = { partId: s.part.id, passed, clean, hints: 0, revealed: misses > 0, wrong: misses, ms: Math.max(0, ms - s.startedMs) };
  return { ...s, results: [...s.results, result], at: Math.min(s.results.length + 1, s.parts.length - 1), pending: s.pending.filter((p) => p !== s.part), score: s.score + (clean ? points(streak) : passed ? 5 : 0), streak, best: Math.max(s.best, streak), startedMs: ms };
}
const miss = (s: Learn, note: Note | null): Learn => (s.kind === 'try' ? { ...s, shown: true, text: '', note: note && { tone: 'info', text: note.text } } : { ...s, shown: true, text: '', note, streak: 0, misses: s.extra ? s.misses : { ...s.misses, [s.part.id]: (s.misses[s.part.id] ?? 0) + 1 } });

function onward(s: Learn, ms: number): Learn {
  if (s.kind === 'try') return advance({ ...s, pending: [...s.pending, s.part], note: null });
  return advance({ ...(!s.extra && (s.misses[s.part.id] ?? 0) >= TRIES ? book(s, false, ms) : s), note: null }); // stays in the queue, or is left for another round
}
function named(s: Learn, ms: number, text: string): Learn {
  if (s.extra) return advance({ ...s, note: right(text) });
  const echo = s.kind === 'ask' && s.seen.at(-2) === s.part.id; // nothing came in between, so it says little about memory
  return advance({ ...book(s, !echo, ms), note: right(text) });
}

export function learnStep(s: Learn, a: LearnAction, judge: Judge): Learn {
  if (s.done) return s;
  const open = !s.shown, done = (text: string, ms: number) => (open ? named(s, ms, text) : onward(s, ms));
  switch (a.do) {
    case 'text': return judge.complete(a.text, s.part) ? done(s.part.name, a.ms) : { ...s, text: a.text, note: open && a.text && s.note?.tone !== 'right' ? null : s.note };
    case 'reveal': return open ? miss(s, null) : s;
    case 'submit': {
      if (!s.text.trim()) return open ? s : onward(s, a.ms);
      const v = judge.judge(s.text, s.part);
      if (v.kind === 'right') return done(v.typo ? `${v.spelling} (you typed “${s.text.trim()}”)` : s.part.name, a.ms);
      const nudge = s.nudge + 1;
      if (!open) return { ...s, nudge };
      if (v.kind === 'near') return { ...s, nudge, note: { tone: 'info', text: 'Nearly. Check the spelling.' } };
      return { ...miss(s, { tone: 'wrong', text: v.kind === 'other' ? `Not the ${lower(v.part.name)}. This is the ${lower(s.part.name)}.` : `Not that one. This is the ${lower(s.part.name)}.` }), nudge: s.kind === 'try' ? s.nudge : nudge };
    }
  }
}
