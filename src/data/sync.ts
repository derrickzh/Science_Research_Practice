// Keeps progress in step between my devices when the app runs as a private page on claude.ai.
// Each device appends to its own log documents and reads everyone else's, so two devices can never overwrite each other.
// The rule that makes it safe: anything saved here that the shared store does not hold yet gets sent again.
import type { Answer, Round } from './db';

export type Values = Record<string, { value: unknown; at: number }>;
export interface Entries { answers: Answer[]; rounds: Round[]; values: Values }
export type Status = 'local' | 'connecting' | 'synced' | 'waiting';

interface Snap { id: string; exists: boolean; data(): Record<string, unknown> | undefined }
export interface Collection {
  doc(id: string): { set(data: Record<string, unknown>): Promise<void> };
  onSnapshot(next: (s: { docs: Snap[]; metadata: { fromCache: boolean } }) => void, error?: (e: { code: string }) => void): () => void;
}
interface Log { answers: Answer[]; rounds: Round[] }

export const CHUNK = 250; // entries per document, well under the size limit of one document
export const keyOf = (e: Answer | Round) => `${e.at}|${e.mode}|${'partId' in e ? e.partId : 'round'}`;
const bare = <T extends { id?: number }>({ id: _, ...rest }: T) => rest as T; // the row number means nothing on another device
const list = <T,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);

export class Sync {
  private logs = new Map<string, Log>(); private values: Values = {}; private answered = false; private busy = false; private retry = 0; private timer: ReturnType<typeof setTimeout> | undefined; private stop: () => void = () => {};
  constructor(private col: Collection, private device: string, private local: () => Entries, private merge: (e: Entries) => void, private status: (s: Status) => void, private wait = 1500) {}

  start() {
    this.status('connecting');
    this.stop = this.col.onSnapshot((s) => {
      this.logs.clear(); this.values = {};
      for (const d of s.docs) {
        const body = d.data(); if (!body) continue;
        if (d.id === 'settings') this.values = (body.values ?? {}) as Values;
        else if (d.id.startsWith('log-')) this.logs.set(d.id, { answers: list<Answer>(body.answers), rounds: list<Round>(body.rounds) });
      }
      this.merge({ answers: [...this.logs.values()].flatMap((l) => l.answers), rounds: [...this.logs.values()].flatMap((l) => l.rounds), values: this.values });
      if (s.metadata.fromCache) return; // may be older than what another device saved: read it, never write from it
      this.answered = true; this.retry = 0; void this.push();
    }, () => { this.answered = false; this.status('waiting'); });
  }
  end() { this.stop(); clearTimeout(this.timer); }
  /** Something was saved here. Sends it shortly, several answers at a time. */
  touch() { clearTimeout(this.timer); this.timer = setTimeout(() => void this.push(), this.wait); }

  private missing() {
    const have = new Set([...this.logs.values()].flatMap((l) => [...l.answers, ...l.rounds].map(keyOf))), { answers, rounds, values } = this.local();
    return { answers: answers.filter((a) => !have.has(keyOf(a))), rounds: rounds.filter((r) => !have.has(keyOf(r))), values: Object.fromEntries(Object.entries(values).filter(([k, v]) => v.at > (this.values[k]?.at ?? -1))) };
  }
  async push(): Promise<void> {
    if (!this.answered || this.busy) return; this.busy = true;
    try {
      for (let more = this.missing(); more.answers.length || more.rounds.length || Object.keys(more.values).length; more = this.missing()) {
        if (Object.keys(more.values).length) { const values = { ...this.values, ...more.values }; await this.col.doc('settings').set({ values }); this.values = values; continue; }
        const mine = [...this.logs.keys()].filter((k) => k.startsWith(`log-${this.device}-`)).map((k) => +k.split('-').pop()!), last = Math.max(0, ...mine), size = (n: number) => { const l = this.logs.get(`log-${this.device}-${n}`); return l ? l.answers.length + l.rounds.length : 0; };
        const n = size(last) >= CHUNK ? last + 1 : last, id = `log-${this.device}-${n}`, old = this.logs.get(id) ?? { answers: [], rounds: [] }, room = CHUNK - size(n);
        const answers = more.answers.slice(0, room).map(bare), rounds = more.rounds.slice(0, room - answers.length).map(bare), next = { answers: [...old.answers, ...answers], rounds: [...old.rounds, ...rounds] };
        await this.col.doc(id).set(next); this.logs.set(id, next);
      }
      this.status('synced');
    } catch { this.status('waiting'); clearTimeout(this.timer); this.timer = setTimeout(() => void this.push(), Math.min(300_000, 5_000 * 2 ** this.retry++)); }
    finally { this.busy = false; }
  }
}
