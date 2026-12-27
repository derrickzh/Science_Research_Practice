import { create } from 'zustand';
import { addAnswer, Database, type Answer, type Round } from './db';
import type { Level } from './types';
import type { Stats } from '../logic/rounds';
import type { Theme } from '../scene/materials';

interface Settings { theme: Theme; level: Level; muted: boolean; cardFront: 'name' | 'function' }
interface Store {
  ready: boolean; settings: Settings; stats: Stats; rounds: Round[];
  problem: string | null; // set when the browser refuses to save
  open: () => Promise<void>;
  set: (patch: Partial<Settings>) => void;
  answer: (a: Answer) => void;
  round: (r: Round) => void;
}
export const db = new Database();
const savedTheme = () => { try { return localStorage.getItem('theme') as Theme | null; } catch { return null; } };
const firstTheme = (): Theme => savedTheme() ?? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');

export const useStore = create<Store>((set, get) => {
  const failed = (e: unknown) => { console.warn('Saving failed', e); set({ problem: 'This browser is not letting me save. Progress will be lost when you close the page.' }); };
  return {
    ready: false, settings: { theme: firstTheme(), level: 1, muted: false, cardFront: 'name' }, stats: {}, rounds: [], problem: null,
    open: async () => {
      try {
        const [answers, rounds, saved] = await Promise.all([db.answers.orderBy('id').toArray(), db.rounds.orderBy('id').toArray(), db.settings.toArray()]);
        set({ stats: answers.reduce(addAnswer, {} as Stats), rounds, settings: { ...get().settings, ...Object.fromEntries(saved.map((s) => [s.key, s.value])) } });
      } catch (e) { failed(e); }
      set({ ready: true });
    },
    set: (patch) => {
      set({ settings: { ...get().settings, ...patch } });
      if (patch.theme) try { localStorage.setItem('theme', patch.theme); } catch { /* the database copy is enough */ } // read before first paint
      db.settings.bulkPut(Object.entries(patch).map(([key, value]) => ({ key, value }))).catch(failed);
    },
    answer: (a) => { set({ stats: addAnswer(get().stats, a) }); db.answers.add(a).catch(failed); },
    round: (r) => { set({ rounds: [...get().rounds, r] }); db.rounds.add(r).catch(failed); },
  };
});
