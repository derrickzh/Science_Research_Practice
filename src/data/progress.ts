// Everything the home screen, the reviews and the plan need to know, worked out from the answers and the settings.
import { useEffect, useMemo, useState } from 'react';
import { achievements, passesOf, tally, xpOf, type Passes } from '../logic/mastery';
import { dayIn, dayOf, daysTo, type Day } from '../logic/days';
import { pickDaily, type Asked } from '../logic/daily';
import { dueOn, remember, TRACKS, weakestOn, type Memory, type Track } from '../logic/memory';
import { dueByDay, fillDay, forecast, paceOf, planSteps, progressOf, speedOf, type PlanStep } from '../logic/plan';
import { goalOn, streakOf, timeByDay } from '../logic/streak';
import { partsOf, poolFor, type Data } from './atlas';
import { useStore, type Settings } from './store';
import type { Answer, Round } from './db';
import { MODES, type Part, type Unit } from './types';

const ORDER = MODES.map((m) => m.id), BY_TRACK = Object.fromEntries(TRACKS.map((t) => [t.id, t.mode])) as Record<Track, 'recall'>;
export type Next = { kind: 'review' | 'refresh' | 'daily' } | { kind: 'step'; step: PlanStep };
interface Facts { log: Answer[]; rounds: Round[]; settings: Settings }

export function work(data: Data, { log, rounds, settings }: Facts, today: Day) {
  const { level, focus, only, target, goals } = settings, units = data.atlas.units, parts = data.atlas.parts.filter((p) => p.level <= level), unitOf = (p: Part) => data.unit.get(p.unit)!;
  const may = new Set(units.flatMap((u) => TRACKS.flatMap((t) => poolFor(data, u, level, t.mode).map((p) => `${p.id}|${t.id}`)))), asks = (p: Part, t: Track) => may.has(`${p.id}|${t}`), nameOf = (id: string) => data.part.get(id)?.name;
  const passedIn = new Set(log.filter((a) => a.passed).map((a) => `${a.partId}|${a.mode}`)), speed = speedOf(log), cost = (m: Memory) => speed(BY_TRACK[m.track]);
  const memories = remember(log, nameOf), mine = parts.flatMap((p) => TRACKS.flatMap((t) => { const m = memories.get(`${p.id}|${t.id}`); return m && asks(p, t.id) ? [m] : []; }));
  const steps = planSteps({ units, modes: ORDER, pool: (u, m) => poolFor(data, u, level, m), passed: (p, m) => passedIn.has(`${p.id}|${m}`), focus, only, speed }), open = steps.filter((s) => s.left);
  const time = timeByDay(log), goal = goalOn(goals, today), spent = time.get(today) ?? 0, due = dueOn(memories, today, parts, asks);
  const load = { work: open.reduce((n, s) => n + s.ms, 0), due: dueByDay(mine, today, cost), spent }, ahead = forecast(load, today, goal, paceOf(time, today), target);
  const dailyDone = rounds.filter((r) => r.mode === 'daily'), streak = streakOf(time, goals, new Set(dailyDone.map(dayIn)), today), left = Math.max(0, goal * 60_000 - spent);
  const day = fillDay(left || goal * 60_000, due, open, cost), passes: Passes = passesOf(log), weakest = () => weakestOn(memories, today, parts, asks);
  const next: Next = due.length ? { kind: 'review' } : ahead.target?.reviewing && weakest().length ? { kind: 'refresh' } : open[0] ? { kind: 'step', step: open[0] } : weakest().length ? { kind: 'refresh' } : { kind: 'daily' };
  return {
    today, parts, asks, unitOf, steps, open, percent: progressOf(steps), speed, goal, spent, left, due, weakest, day, next, ahead, streak, passes, memories,
    xp: xpOf(log, rounds), xpToday: xpOf(log, rounds, today), dailyToday: dailyDone.find((r) => dayIn(r) === today) ?? null,
    of: (u: Unit) => ({ ...tally(passes, partsOf(data, u).filter((p) => p.level <= level)), started: log.some((a) => a.unit === u.id) }),
  };
}
export type Progress = ReturnType<typeof work>;

/** Today's date, kept right when the page stays open past midnight. */
export function useToday(): Day {
  const [day, setDay] = useState(() => dayOf(Date.now()));
  useEffect(() => { const look = () => setDay(dayOf(Date.now())), t = setInterval(look, 20_000); document.addEventListener('visibilitychange', look); return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); }; }, []);
  return day;
}
export function useProgress(data: Data): Progress {
  const { log, rounds, settings } = useStore(), today = useToday();
  return useMemo(() => work(data, { log, rounds, settings }, today), [data, log, rounds, settings, today]);
}
export const nowAt = (data: Data) => work(data, useStore.getState(), dayOf(Date.now()));

/** Today's ten questions. They are chosen from what I knew before today, and kept from the first look on. */
export function dailyFor(data: Data, today: Day): Asked[] {
  const { log, settings, set } = useStore.getState(), kept = settings.daily;
  if (kept?.day === today && kept.asked.length && kept.asked.every((q) => data.part.has(q.partId))) return kept.asked;
  const before = work(data, { log: log.filter((a) => dayIn(a) < today), rounds: [], settings }, today), units = [...new Set([...before.steps.map((s) => s.unit.id), ...data.atlas.units.map((u) => u.id)])];
  const asked = pickDaily({ day: today, parts: before.parts, units, memories: before.memories, asks: before.asks }); set({ daily: { day: today, asked } }); return asked;
}
/** Questions of today's ten that are already answered. Each stands for one answer. */
export const answeredToday = (log: readonly Answer[], today: Day) => log.filter((a) => a.from === 'daily' && dayIn(a) === today);
/** Achievements that came with the answers since a moment. */
export function wonSince(data: Data, at: number) {
  const { log, rounds } = useStore.getState(), { units, parts } = data.atlas, full = (l: Answer[], r: Round[]) => new Set(achievements(l, r, units, parts).filter((a) => a.have >= a.need).map((a) => a.id));
  const old = full(log.filter((a) => a.at < at), rounds.filter((r) => r.at < at)); return achievements(log, rounds, units, parts).filter((a) => a.have >= a.need && !old.has(a.id));
}
export const inWords = (day: Day, today: Day) => { const n = daysTo(today, day); if (n === 0) return 'today'; if (n === 1) return 'tomorrow'; const [y, m, d] = day.split('-').map(Number) as [number, number, number]; return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', ...(Math.abs(n) > 300 ? { year: 'numeric' } : {}) }); };
export const minutesText = (ms: number) => { const m = Math.max(1, Math.round(ms / 60_000)); return m < 90 ? `${m} min` : `${Math.round(m / 6) / 10} hours`; };

const mode = (id: string) => MODES.find((m) => m.id === id)!.name;
/** The best next thing, as a label, a longer line and a place to go. */
export function nextUp({ next, due, day, speed }: Progress): { text: string; line: string; to: string } {
  const batch = due.slice(0, roundOf(due.length));
  switch (next.kind) {
    case 'review': return { text: 'Reviews', line: `${due.length} ${due.length === 1 ? 'review is' : 'reviews are'} due${day.waiting ? `. ${day.reviews.length} fit into today, the rest move to the next days` : `, about ${minutesText(due.reduce((n, m) => n + speed(BY_TRACK[m.track]), 0))}`}.${batch.length < due.length ? ` ${batch.length} in this round.` : ''}`, to: '/review' };
    case 'refresh': return { text: 'Go over the weakest parts', line: 'Nothing is due. This goes over what you are most likely to forget.', to: '/review' };
    case 'daily': return { text: 'Daily 10', line: 'The plan is done and nothing is due. Ten mixed questions keep it fresh.', to: '/daily' };
    case 'step': { const s = next.step; return { text: `${mode(s.mode)}, ${s.unit.title}`, line: `${s.left} ${s.left === 1 ? 'part' : 'parts'} to go, about ${minutesText(s.ms)}.`, to: `/practice/${s.unit.id}/${s.mode}` }; }
  }
}
/** A long queue is taken ten at a time. */
export const roundOf = (n: number) => (n > 12 ? 10 : n);
