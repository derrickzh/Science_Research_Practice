// Everything I do is saved in this browser (IndexedDB). Nothing leaves the machine.
import Dexie, { type EntityTable } from 'dexie';
import type { Mode } from './types';
import type { Result } from '../logic/session';
import type { Stat, Stats } from '../logic/rounds';

export interface Answer extends Omit<Result, never> { id?: number; mode: Mode; unit: string; at: number }
export interface Round { id?: number; mode: Mode; unit: string; at: number; ms: number; clean: number; total: number; score: number }
export interface Setting { key: string; value: unknown }

export class Database extends Dexie {
  answers!: EntityTable<Answer, 'id'>; rounds!: EntityTable<Round, 'id'>; settings!: EntityTable<Setting, 'key'>;
  constructor(name = 'neuroatlas') { super(name); this.version(1).stores({ answers: '++id, partId, at', rounds: '++id, unit, at', settings: 'key' }); }
}

export function addAnswer(stats: Stats, a: Pick<Answer, 'partId' | 'mode' | 'passed' | 'at'>): Stats {
  const old: Stat = stats[a.partId]?.[a.mode] ?? { tries: 0, passed: 0, lastPassed: false, lastAt: 0 };
  return { ...stats, [a.partId]: { ...stats[a.partId], [a.mode]: { tries: old.tries + 1, passed: old.passed + Number(a.passed), lastPassed: a.passed, lastAt: a.at } } };
}
