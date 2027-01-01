// A round that mixes units and kinds of question: reviews and the Daily 10. Each question runs on the same machine as in its own step, one part at a time.
import type { Mode, Part } from '../data/types';
import type { Judge } from './answers';
import { quizStep, startQuiz, type Question, type Quiz, type QuizAction } from './functions';
import { points, start, step, type Action, type Note, type Result, type Session } from './session';

export interface Item { part: Part; mode: Mode; question?: Question } // question: for the function quiz
export interface Mixed {
  mode: 'review' | 'daily'; items: Item[]; parts: Part[]; at: number; cur: Session | Quiz;
  results: Result[]; score: number; streak: number; best: number; nudge: number; note: Note | null; done: boolean;
}
const begin = (i: Item, startedMs: number, note: Note | null): Session | Quiz => ({ ...(i.question ? startQuiz([i.question]) : start(i.mode, [i.part])), startedMs, note });
export const startMixed = (mode: Mixed['mode'], items: Item[]): Mixed => ({ mode, items, parts: items.map((i) => i.part), at: 0, cur: items[0] ? begin(items[0], 0, null) : start('recall', []), results: [], score: 0, streak: 0, best: 0, nudge: 0, note: null, done: !items.length });

export function mixedStep(s: Mixed, a: Action | QuizAction, judge: Judge): Mixed {
  if (s.done) return s;
  const cur = 'questions' in s.cur ? quizStep(s.cur, a as QuizAction, judge) : step(s.cur, a as Action, judge), slipped = cur.nudge > s.cur.nudge;
  if (!cur.done) return cur === s.cur ? s : { ...s, cur, note: cur.note, nudge: s.nudge + Number(slipped), streak: cur.revealed || cur.wrong > s.cur.wrong ? 0 : s.streak };
  const result = cur.results[0]!, streak = result.clean ? s.streak + 1 : 0, at = s.at + 1, done = at >= s.items.length;
  const out: Mixed = { ...s, results: [...s.results, result], score: s.score + (result.clean ? points(streak) : 0), streak, best: Math.max(s.best, streak), done, at: done ? s.at : at, note: cur.note };
  return done ? { ...out, cur } : { ...out, cur: begin(s.items[at]!, cur.startedMs, cur.note) };
}
