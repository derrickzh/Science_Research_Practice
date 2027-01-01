// One practice round as a pure state machine: (state, action) => state.
import type { Mode, Part } from '../data/types';
import type { Judge } from './answers';

export interface Result { partId: string; passed: boolean; clean: boolean; hints: number; revealed: boolean; wrong: number; ms: number; named?: boolean; told?: boolean; found?: boolean } // the halves of Put it together (named, told) and Track it down (found, named)
export type Note =
  | { tone: 'right'; text: string } | { tone: 'wrong'; text: string } | { tone: 'info'; text: string };
export interface Session {
  mode: Mode; parts: Part[]; at: number;
  text: string;         // what is typed so far
  wrong: number; revealed: boolean;
  clicked: string | null; // the wrong structure that was clicked (Find it)
  note: Note | null; nudge: number; // nudge changes on every mistake, to replay the shake
  results: Result[]; score: number; streak: number; best: number; startedMs: number; done: boolean;
}
export type Action =
  | { do: 'text'; text: string; ms: number }
  | { do: 'submit'; ms: number }
  | { do: 'reveal' }
  | { do: 'pick'; partId: string | null; name: string; right: boolean; fits?: boolean; ms: number } // fits: not the one meant, but the question could describe it too
  | { do: 'next'; ms: number };

const fresh = () => ({ text: '', wrong: 0, revealed: false, clicked: null });
export const start = (mode: Mode, parts: Part[]): Session => ({ mode, parts, at: 0, ...fresh(), note: null, nudge: 0, results: [], score: 0, streak: 0, best: 0, startedMs: 0, done: parts.length === 0 });

/** Points for an answer that was right the first time. Grows a little with the streak. */
export const points = (streak: number) => 10 + Math.min(5, streak - 1);

function finish(s: Session, ms: number, note: Note | null): Session {
  const part = s.parts[s.at]!, clean = !s.revealed && s.wrong === 0;
  const streak = clean ? s.streak + 1 : 0;
  const result: Result = { partId: part.id, passed: clean, clean, hints: 0, revealed: s.revealed, wrong: s.wrong, ms: Math.max(0, ms - s.startedMs) };
  const earned = clean ? points(streak) : s.revealed || s.clicked ? 0 : 5;
  const at = s.at + 1, done = at >= s.parts.length;
  return { ...s, ...fresh(), at: done ? s.at : at, done, results: [...s.results, result], score: s.score + earned, streak, best: Math.max(s.best, streak), startedMs: ms, note };
}

const right = (text: string): Note => ({ tone: 'right', text });
const miss = (s: Session, text: string): Session => ({ ...s, wrong: s.wrong + 1, streak: 0, note: { tone: 'wrong', text }, nudge: s.nudge + 1 });

export function step(s: Session, a: Action, judge: Judge): Session {
  if (s.done) return s;
  const part = s.parts[s.at]!;
  switch (a.do) {
    case 'text':
      if (s.mode !== 'recall') return s;
      if (judge.complete(a.text, part)) return finish({ ...s, text: a.text }, a.ms, s.revealed ? null : right(part.name));
      return { ...s, text: a.text, note: s.note?.tone === 'right' || !a.text ? s.note : null };
    case 'submit': {
      if (s.mode === 'find') return s.clicked !== null || s.revealed ? finish(s, a.ms, null) : s;
      if (s.revealed && !s.text.trim()) return finish(s, a.ms, null);
      if (!s.text.trim()) return s;
      const v = judge.judge(s.text, part);
      if (v.kind === 'right') return finish(s, a.ms, right(v.typo ? `${v.spelling} (you typed “${s.text.trim()}”)` : part.name));
      if (s.revealed) return { ...s, nudge: s.nudge + 1 };
      if (v.kind === 'near') return { ...s, note: { tone: 'info', text: 'Nearly. Check the spelling.' }, nudge: s.nudge + 1 };
      if (v.kind === 'other') return { ...miss(s, `This is not the ${lower(v.part.name)}. Try again.`), text: '' };
      return { ...miss(s, 'Not that one. Try again, or show the answer.'), text: '' };
    }
    case 'reveal':
      return s.revealed || s.clicked !== null ? s : { ...s, revealed: true, streak: 0, text: '', note: null };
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

/** What the end screen needs, from any kind of round. */
export type Finished = Pick<Session, 'parts' | 'results' | 'score' | 'best'> & { mode: Mode | 'review' | 'daily' };
export function summary(s: Finished) {
  const clean = s.results.filter((r) => r.clean).length, total = s.results.length;
  return { clean, total, accuracy: total ? Math.round((100 * clean) / total) : 0, ms: s.results.reduce((t, r) => t + r.ms, 0), missed: s.results.filter((r) => !r.clean).map((r) => s.parts.find((p) => p.id === r.partId)!) };
}
