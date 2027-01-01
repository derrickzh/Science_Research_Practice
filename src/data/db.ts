// Everything I do is saved in this browser (IndexedDB). On my private claude.ai page it is also kept in step between devices: see sync.ts.
import Dexie, { type EntityTable } from 'dexie';
import { MODES, type LoggedMode } from './types';
import type { Result } from '../logic/session';
import type { Stat, Stats } from '../logic/rounds';
import type { Entries, Values } from './sync';

export interface Answer extends Omit<Result, never> { id?: number; mode: LoggedMode; unit: string; at: number; day?: string; from?: 'review' | 'daily' } // day: my local date then. from: the mixed round it belongs to
export interface Round { id?: number; mode: LoggedMode; unit: string; at: number; ms: number; clean: number; total: number; score: number; day?: string }
export interface Setting { key: string; value: unknown; at?: number }

export class Database extends Dexie {
  answers!: EntityTable<Answer, 'id'>; rounds!: EntityTable<Round, 'id'>; settings!: EntityTable<Setting, 'key'>;
  constructor(name = 'neuroatlas') { super(name); this.version(1).stores({ answers: '++id, partId, at', rounds: '++id, unit, at', settings: 'key' }); }
}

/** Answers may arrive out of order from another device, so “last” goes by the time of the answer. */
export function addAnswer(stats: Stats, a: Pick<Answer, 'partId' | 'mode' | 'passed' | 'at'>): Stats {
  const old: Stat = stats[a.partId]?.[a.mode] ?? { tries: 0, passed: 0, lastPassed: false, lastAt: 0 }, newest = a.at >= old.lastAt;
  return { ...stats, [a.partId]: { ...stats[a.partId], [a.mode]: { tries: old.tries + 1, passed: old.passed + Number(a.passed), lastPassed: newest ? a.passed : old.lastPassed, lastAt: Math.max(a.at, old.lastAt) } } };
}

// ---------- a copy in a file ----------
export const toFile = (e: Entries, at = Date.now()) => JSON.stringify({ app: 'NeuroAtlas', version: 1, savedAt: at, ...e, answers: e.answers.map(({ id: _, ...a }) => a), rounds: e.rounds.map(({ id: _, ...r }) => r) });
const modes = new Set<unknown>([...MODES.map((m) => m.id), 'review', 'daily', 'type', 'test']), num = (v: unknown) => typeof v === 'number' && Number.isFinite(v), row = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isAnswer = (v: unknown): v is Answer => row(v) && typeof v.partId === 'string' && modes.has(v.mode) && typeof v.passed === 'boolean' && num(v.at);
const isRound = (v: unknown): v is Round => row(v) && typeof v.unit === 'string' && modes.has(v.mode) && num(v.at) && num(v.total);
/** Reads a saved copy. Throws a message for me when the file is something else. */
export function fromFile(text: string): Entries {
  let d: unknown; try { d = JSON.parse(text); } catch { d = null; }
  if (!row(d) || d.app !== 'NeuroAtlas' || !Array.isArray(d.answers) || !Array.isArray(d.rounds)) throw new Error('That file is not a NeuroAtlas copy.');
  if (d.version !== 1) throw new Error('That copy comes from a newer NeuroAtlas. Update this one first.');
  const values = Object.fromEntries(Object.entries(row(d.values) ? d.values : {}).filter(([, v]) => row(v) && num(v.at))) as Values;
  return { answers: d.answers.filter(isAnswer), rounds: d.rounds.filter(isRound), values };
}
