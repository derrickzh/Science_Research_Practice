// What I have learned: parts learned and mastered, XP, and achievements. All of it is worked out from the answers, so it can never disagree with them.
import type { LoggedMode, Part, Unit } from '../data/types';
import { dayIn, daysTo, type Day } from './days';

interface Logged { partId: string; mode: LoggedMode; passed: boolean; clean: boolean; at: number; day?: Day }
interface Played { mode: LoggedMode; unit: string; at: number; day?: Day; clean: number; total: number }

/** The days on which each part passed Test it. One day makes it learned, two different days make it mastered. */
export type Passes = Map<string, Day[]>;
export function passesOf(log: readonly Logged[]): Passes {
  const out: Passes = new Map(); for (const a of log) if (a.mode === 'recall' && a.passed) { const l = out.get(a.partId) ?? [], d = dayIn(a); if (!l.includes(d)) out.set(a.partId, [...l, d].sort()); } return out;
}
export const learned = (p: Passes, id: string) => (p.get(id)?.length ?? 0) > 0;
export const mastered = (p: Passes, id: string) => (p.get(id)?.length ?? 0) > 1;
export const tally = (p: Passes, parts: readonly Part[]) => ({ total: parts.length, learned: parts.filter((x) => learned(p, x.id)).length, mastered: parts.filter((x) => mastered(p, x.id)).length });

// ---------- XP ----------
export const XP = { clean: 10, tried: 3, mastered: 25, daily: 30 };
/** Points for a question count once a day for each part and step, so drilling the same easy part does not pay. */
export function xpOf(log: readonly Logged[], rounds: readonly Played[], day?: Day): number {
  const best = new Map<string, number>(); for (const a of log) { const d = dayIn(a); if (day && d !== day) continue; const k = `${d}|${a.mode}|${a.partId}`; best.set(k, Math.max(best.get(k) ?? 0, a.clean ? XP.clean : XP.tried)); }
  let xp = 0; for (const n of best.values()) xp += n;
  for (const days of passesOf(log).values()) if (days.length > 1 && (!day || days[1] === day)) xp += XP.mastered;
  return xp + XP.daily * new Set(rounds.filter((r) => r.mode === 'daily' && (!day || dayIn(r) === day)).map(dayIn)).size;
}

// ---------- achievements ----------
export interface Achievement { id: string; name: string; line: string; have: number; need: number }
const distinct = (log: readonly Logged[], mode: LoggedMode, days = 1) => { const m = new Map<string, Set<Day>>(); for (const a of log) if (a.mode === mode && a.passed) m.set(a.partId, (m.get(a.partId) ?? new Set()).add(dayIn(a))); return [...m.values()].filter((d) => d.size >= days).length; };
/** Ten things worth being proud of. Each needs something learned. None can be had for time spent. */
export function achievements(log: readonly Logged[], rounds: readonly Played[], units: readonly Unit[], parts: readonly Part[]): Achievement[] {
  const passes = passesOf(log), done = (list: readonly Part[]) => tally(passes, list).mastered, basics = parts.filter((p) => p.level === 1), nerves = basics.filter((p) => p.unit === 'cranial-nerves');
  const share = units.map((u) => basics.filter((p) => p.unit === u.id)).filter((l) => l.length >= 7).map((l) => ({ have: done(l), need: l.length })).sort((a, b) => b.have / b.need - a.have / a.need)[0] ?? { have: 0, need: 1 };
  const misses = new Map<string, number>(); let comeback = 0; const back = new Set<string>();
  for (const a of [...log].sort((x, y) => x.at - y.at)) if (a.mode === 'recall') { if (!a.passed) misses.set(a.partId, (misses.get(a.partId) ?? 0) + 1); else if ((misses.get(a.partId) ?? 0) >= 3 && mastered(passes, a.partId)) back.add(a.partId); } comeback = back.size;
  const kept = Math.max(0, ...[...passes.values()].map((d) => daysTo(d[0]!, d.at(-1)!))), sheet = Math.max(0, ...rounds.filter((r) => r.mode === 'daily').map((r) => r.clean));
  const list: Achievement[] = [
    { id: 'first', name: 'First name', line: 'Name a lit structure from memory in Test it.', have: distinct(log, 'recall'), need: 1 },
    { id: 'ten', name: 'Ten by heart', line: 'Name ten different structures from memory.', have: distinct(log, 'recall'), need: 10 },
    { id: 'purpose', name: 'Form and function', line: 'Put ten structures together: the name and the function, both right the first time.', have: distinct(log, 'both'), need: 10 },
    { id: 'works', name: 'How it works', line: 'Get the function of 25 structures right on two different days.', have: distinct(log, 'quiz', 2), need: 25 },
    { id: 'map', name: 'Map reader', line: 'Find 50 different structures on the first try.', have: distinct(log, 'find'), need: 50 },
    { id: 'back', name: 'Comeback', line: 'Master a structure that you missed at least three times in Test it.', have: comeback, need: 1 },
    { id: 'sheet', name: 'Clean sheet', line: 'Get all ten questions of a Daily 10 right the first time.', have: sheet, need: 10 },
    { id: 'kept', name: 'It stuck', line: 'Name a structure from memory 30 days after the first time.', have: kept, need: 30 },
    { id: 'nerves', name: 'All twelve', line: 'Master the twelve cranial nerves.', have: done(nerves), need: nerves.length },
    { id: 'unit', name: 'One unit down', line: 'Master every Basics part of a unit that has at least seven.', ...share },
  ];
  return list.map((a) => ({ ...a, have: Math.min(a.have, a.need) }));
}
