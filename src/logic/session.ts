// One practice round as a pure state machine: (state, action) => state.
import type { Mode, Part } from '../data/types';
import type { Judge } from './answers';

export interface Result { partId: string; passed: boolean; clean: boolean; hints: number; revealed: boolean; wrong: number; ms: number }
export type Note =
  | { tone: 'right'; text: string } | { tone: 'wrong'; text: string } | { tone: 'info'; text: string };
export interface Session {
  mode: Mode; parts: Part[]; at: number;
  text: string;         // what is typed so far
  shown: string;        // the faint name being typed over (Type it)
  slips: number; hints: number; wrong: number; revealed: boolean;
  clicked: string | null; // the wrong structure that was clicked (Find it)
  note: Note | null; nudge: number; // nudge changes on every mistake, to replay the shake
  results: Result[]; score: number; streak: number; best: number; startedMs: number; done: boolean;
}
export type Action =
  | { do: 'text'; text: string; ms: number }
  | { do: 'submit'; ms: number }
  | { do: 'hint' } | { do: 'reveal' }
  | { do: 'pick'; partId: string | null; name: string; right: boolean; ms: number }
  | { do: 'next'; ms: number };

const fresh = (part?: Part) => ({ text: '', shown: part?.name ?? '', slips: 0, hints: 0, wrong: 0, revealed: false, clicked: null });
export const start = (mode: Mode, parts: Part[]): Session => ({ mode, parts, at: 0, ...fresh(parts[0]), note: null, nudge: 0, results: [], score: 0, streak: 0, best: 0, startedMs: 0, done: parts.length === 0 });

const isLetter = (c: string) => /[\p{L}\p{N}]/u.test(c);
/** Positions of the letters in a name that a hint can fill in, after the first. */
export const hintable = (name: string) => [...name].flatMap((c, i) => (i > 0 && isLetter(c) ? [i] : []));

function finish(s: Session, ms: number, note: Note | null): Session {
  const part = s.parts[s.at]!, clean = !s.revealed && s.hints === 0 && s.wrong === 0 && s.slips <= 1;
  const passed = s.mode === 'type' || clean, streak = clean ? s.streak + 1 : 0;
  const result: Result = { partId: part.id, passed, clean, hints: s.hints, revealed: s.revealed, wrong: s.wrong + s.slips, ms: Math.max(0, ms - s.startedMs) };
  const points = clean ? 10 + Math.min(5, streak - 1) : s.revealed || s.clicked ? 0 : 5;
  const at = s.at + 1, done = at >= s.parts.length;
  return { ...s, ...fresh(s.parts[at]), at: done ? s.at : at, done, results: [...s.results, result], score: s.score + points, streak, best: Math.max(s.best, streak), startedMs: ms, note };
}

const right = (text: string): Note => ({ tone: 'right', text });
const miss = (s: Session, text: string): Session => ({ ...s, wrong: s.wrong + 1, streak: 0, note: { tone: 'wrong', text }, nudge: s.nudge + 1 });

/** Type it: feed new characters one at a time. A wrong key does not move on. Spaces and hyphens can be skipped. */
function typeOver(s: Session, text: string, judge: Judge, ms: number): Session {
  const part = s.parts[s.at]!;
  if (text.length < s.text.length && s.text.startsWith(text)) return { ...s, text };
  let typed = s.text, shown = s.shown, { slips, nudge } = s;
  const same = (a = '', b = '') => a.toLowerCase() === b.toLowerCase() || (/[\s-]/.test(a) && /[\s-]/.test(b));
  for (const c of text.startsWith(s.text) ? text.slice(s.text.length) : text) {
    if (same(shown[typed.length], c)) typed += shown[typed.length];
    else if (/[\s-]/.test(shown[typed.length] ?? '') && same(shown[typed.length + 1], c)) typed += shown.slice(typed.length, typed.length + 2);
    else {
      const other = [part.name, ...part.synonyms].find((n) => n.length > typed.length && same(n.slice(0, typed.length + 1), typed + c)); // they are typing another accepted name
      if (other) { shown = other; typed = other.slice(0, typed.length + 1); }
      else if (c !== ' ') { slips++; nudge++; }
    }
    if (typed.length === shown.length) break;
  }
  const next = { ...s, text: typed, shown, slips, nudge, note: slips > s.slips ? null : s.note };
  return typed.length === shown.length && judge.judge(typed, part).kind === 'right' ? finish(next, ms, right(part.name)) : next;
}

export function step(s: Session, a: Action, judge: Judge): Session {
  if (s.done) return s;
  const part = s.parts[s.at]!;
  switch (a.do) {
    case 'text':
      if (s.mode === 'type') return typeOver(s, a.text, judge, a.ms);
      if (s.mode !== 'test') return s;
      if (judge.complete(a.text, part)) return finish({ ...s, text: a.text }, a.ms, s.revealed ? null : right(part.name));
      return { ...s, text: a.text, note: s.note?.tone === 'right' || !a.text ? s.note : null };
    case 'submit': {
      if (s.mode === 'find') return s.clicked !== null || s.revealed ? finish(s, a.ms, null) : s;
      if (s.revealed && !s.text.trim()) return finish(s, a.ms, null);
      if (!s.text.trim()) return s;
      const v = judge.judge(s.text, part);
      if (v.kind === 'right') return finish(s, a.ms, right(v.typo ? `${v.spelling} (you typed “${s.text.trim()}”)` : part.name));
      if (s.mode === 'type' || s.revealed) return { ...s, nudge: s.nudge + 1 };
      if (v.kind === 'near') return { ...s, note: { tone: 'info', text: 'Nearly. Check the spelling.' }, nudge: s.nudge + 1 };
      if (v.kind === 'other') return { ...miss(s, `This is not the ${lower(v.part.name)}. Try again.`), text: '' };
      return { ...miss(s, 'Not that one. Try again, or take a hint.'), text: '' };
    }
    case 'hint': {
      if (s.mode !== 'test' || s.revealed) return s;
      const hints = s.hints + 1;
      return hints >= hintable(part.name).length ? { ...s, hints, revealed: true, note: null } : { ...s, hints, note: null };
    }
    case 'reveal':
      return s.mode === 'type' || s.revealed || s.clicked !== null ? s : { ...s, revealed: true, streak: 0, text: '', note: null };
    case 'pick':
      if (s.mode !== 'find' || s.clicked !== null || s.revealed) return s;
      if (a.right) return finish(s, a.ms, right(part.name));
      if (!a.partId) return s;
      return { ...miss(s, `You clicked the ${lower(a.name)}. This is the ${lower(part.name)}.`), clicked: a.partId };
    case 'next':
      return s.clicked !== null || s.revealed ? finish(s, a.ms, null) : s;
  }
}

/** Lower-case a name for use inside a sentence, but leave abbreviations such as CA1 alone. */
export const lower = (name: string) => (/^[A-Z][a-z]/.test(name) ? name[0]!.toLowerCase() + name.slice(1) : name);

export function summary(s: Session) {
  const clean = s.results.filter((r) => r.clean).length, total = s.results.length;
  return { clean, total, accuracy: total ? Math.round((100 * clean) / total) : 0, ms: s.results.reduce((t, r) => t + r.ms, 0), missed: s.results.filter((r) => !r.clean).map((r) => s.parts.find((p) => p.id === r.partId)!) };
}
