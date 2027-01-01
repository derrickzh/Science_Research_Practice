import { create } from 'zustand';
import { addAnswer, Database, type Answer, type Round } from './db';
import { hosted, myCollection } from './host';
import { keyOf, Sync, type Entries, type Status, type Values } from './sync';
import { isDay, dayOf, type Day } from '../logic/days';
import type { Asked } from '../logic/daily';
import type { Goal } from '../logic/streak';
import type { Level } from './types';
import type { Stats } from '../logic/rounds';
import type { Theme } from '../scene/materials';

export interface Settings {
  theme: Theme; muted: boolean; level: Level; cardFront: 'name' | 'function';
  setup: boolean; goals: Goal[]; focus: string[]; only: boolean; target: Day | null; // the study plan. only: leave the other units out
  daily: { day: Day; asked: Asked[] } | null; // today's Daily 10, kept so that it stays the same whatever I change
}
const list = <T,>(v: unknown, ok: (x: T) => boolean): v is T[] => Array.isArray(v) && v.every((x) => x && ok(x as T));
/** What follows me between devices, and what a value must look like. Look and sound belong to a device. */
const SHARED: Record<string, (v: unknown) => boolean> = {
  level: (v) => v === 1 || v === 2 || v === 3, cardFront: (v) => v === 'name' || v === 'function', setup: (v) => typeof v === 'boolean', only: (v) => typeof v === 'boolean', target: (v) => v === null || isDay(v),
  goals: (v) => list<Goal>(v, (g) => isDay(g.from) && g.minutes > 0 && g.minutes <= 600), focus: (v) => list<string>(v, (s) => typeof s === 'string'),
  daily: (v) => v === null || (isDay((v as Settings['daily'])?.day) && list<Asked>((v as Settings['daily'])!.asked, (q) => typeof q.partId === 'string' && ['recall', 'find', 'quiz'].includes(q.mode))),
};
const shared = (k: string, v: unknown) => !!SHARED[k]?.(v);
interface Store {
  ready: boolean; settings: Settings; stats: Stats; log: Answer[]; rounds: Round[]; // log: every answer, oldest first
  saving: Status;
  problem: string | null; // set when the browser refuses to save
  open: () => Promise<void>;
  set: (patch: Partial<Settings>) => void;
  answer: (a: Answer) => void;
  round: (r: Round) => void;
  everything: () => Entries;
  /** Adds what is new and leaves the rest alone. Returns how many answers were new. */
  merge: (e: Entries) => number;
}
export const db = new Database();
const savedTheme = () => { try { return localStorage.getItem('theme') as Theme | null; } catch { return null; } };
const firstTheme = (): Theme => savedTheme() ?? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
const newDevice = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(36)).join('');
const byTime = (a: { at: number }, b: { at: number }) => a.at - b.at;

export const useStore = create<Store>((set, get) => {
  const failed = (e: unknown) => { console.warn('Saving failed', e); if (get().saving === 'local') set({ problem: 'This browser is not letting me save. Progress will be lost when you close the page.' }); };
  const answers = new Map<string, Answer>(), rounds = new Map<string, Round>(); let values: Values = {}, sync: Sync | null = null;
  const connect = async (device: string) => {
    const col = await myCollection(); if (!col) { set({ saving: 'local' }); return; }
    set({ problem: null });
    sync = new Sync(col, device, () => get().everything(), (e) => { get().merge(e); }, (saving) => set({ saving })); sync.start();
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void sync?.push(); });
  };
  return {
    ready: false, settings: { theme: firstTheme(), level: 1, muted: false, cardFront: 'name', setup: false, goals: [], focus: [], only: false, target: null, daily: null }, stats: {}, log: [], rounds: [], problem: null, saving: hosted() ? 'connecting' : 'local',
    open: async () => {
      let device = newDevice();
      try {
        const [a, r, saved] = await Promise.all([db.answers.toArray(), db.rounds.toArray(), db.settings.toArray()]), old = saved.find((s) => s.key === 'device'), mine = saved.filter((s) => s.key !== 'device');
        a.forEach((x) => answers.set(keyOf(x), x)); r.forEach((x) => rounds.set(keyOf(x), x));
        values = Object.fromEntries(mine.map((s) => [s.key, { value: s.value, at: s.at ?? 0 }]));
        if (old) device = old.value as string; else await db.settings.put({ key: 'device', value: device });
        set({ stats: [...answers.values()].reduce(addAnswer, {} as Stats), log: [...answers.values()].sort(byTime), rounds: [...rounds.values()].sort(byTime), settings: { ...get().settings, ...Object.fromEntries(mine.filter((s) => !(s.key in SHARED) || shared(s.key, s.value)).map((s) => [s.key, s.value])) } });
      } catch (e) { failed(e); }
      set({ ready: true });
      if (hosted()) void connect(device);
    },
    set: (patch) => {
      set({ settings: { ...get().settings, ...patch } });
      if (patch.theme) try { localStorage.setItem('theme', patch.theme); } catch { /* the database copy is enough */ } // read before first paint
      const at = Date.now(), rows = Object.entries(patch).map(([key, value]) => ({ key, value, at })); for (const { key, value } of rows) values[key] = { value, at };
      db.settings.bulkPut(rows).catch(failed); sync?.touch();
    },
    answer: (given) => { const a = { ...given, day: dayOf(given.at) }; answers.set(keyOf(a), a); set({ stats: addAnswer(get().stats, a), log: [...get().log, a] }); db.answers.add(a).catch(failed); sync?.touch(); },
    round: (given) => { const r = { ...given, day: dayOf(given.at) }; rounds.set(keyOf(r), r); set({ rounds: [...get().rounds, r] }); db.rounds.add(r).catch(failed); sync?.touch(); },
    everything: () => ({ answers: [...answers.values()], rounds: [...rounds.values()], values: Object.fromEntries(Object.entries(values).filter(([k]) => k in SHARED)) }),
    merge: (e) => {
      const a = e.answers.filter((x) => !answers.has(keyOf(x))).map((x) => ({ ...x })), r = e.rounds.filter((x) => !rounds.has(keyOf(x))).map((x) => ({ ...x })), v = Object.entries(e.values).filter(([k, x]) => shared(k, x.value) && x.at > (values[k]?.at ?? 0));
      if (!a.length && !r.length && !v.length) return 0;
      a.forEach((x) => answers.set(keyOf(x), x)); r.forEach((x) => rounds.set(keyOf(x), x)); v.forEach(([k, x]) => { values[k] = x; });
      set({ stats: a.reduce(addAnswer, get().stats), log: [...answers.values()].sort(byTime), rounds: [...rounds.values()].sort(byTime), settings: { ...get().settings, ...Object.fromEntries(v.map(([k, x]) => [k, x.value])) } });
      // Another tab of this browser may have stored some of these rows already.
      void Promise.all([
        db.answers.where('at').anyOf(a.map((x) => x.at)).toArray().then((had) => { const k = new Set(had.map(keyOf)); return db.answers.bulkAdd(a.filter((x) => !k.has(keyOf(x)))); }),
        db.rounds.where('at').anyOf(r.map((x) => x.at)).toArray().then((had) => { const k = new Set(had.map(keyOf)); return db.rounds.bulkAdd(r.filter((x) => !k.has(keyOf(x)))); }),
        db.settings.bulkPut(v.map(([key, x]) => ({ key, ...x }))),
      ]).catch(failed);
      sync?.touch(); return a.length;
    },
  };
});
