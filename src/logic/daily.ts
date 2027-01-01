// The Daily 10: ten questions that stay the same all day. Everything is drawn from the date, so nothing changes when I come back to it.
import type { Mode, Part } from '../data/types';
import { type Day } from './days';
import { memoryKey, strength, TRACKS, type Memories, type Track } from './memory';
import { shuffle } from './rounds';

export interface Asked { partId: string; mode: Mode }
export const DAILY = 10;
/** Random numbers that depend only on the text. */
export function seededBy(text: string): () => number {
  let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
interface Input { day: Day; parts: readonly Part[]; units: readonly string[]; memories: Memories; asks: (p: Part, t: Track) => boolean } // memories: as they were before today. units: in plan order
interface Option { part: Part; track: Track; need: number }

/** Mixes weak and due parts from two or three units. Without enough of those, parts of the same units that I have met least come in, as questions with a choice. */
export function pickDaily({ day, parts, units, memories, asks }: Input): Asked[] {
  const random = seededBy(`daily ${day}`), options: Option[] = [];
  for (const part of parts) for (const { id: track } of TRACKS) {
    if (!asks(part, track)) continue; const m = memories.get(memoryKey(part.id, track));
    if (m) options.push({ part, track, need: 1 + (m.known ? 0 : 0.5) + (m.due <= day ? 0.4 : 0) + (1 - strength(m, day)) + random() * 0.2 });
    else if (track !== 'name') options.push({ part, track, need: random() * 0.5 }); // a name I have never met cannot be recalled
  }
  const weight = (u: string) => options.filter((o) => o.part.unit === u && o.need >= 1).map((o) => o.need).sort((a, b) => b - a).slice(0, 5).reduce((n, x) => n + x, 0);
  const order = units.filter((u) => options.some((o) => o.part.unit === u)).map((u, i) => ({ u, w: weight(u), i })).sort((a, b) => b.w - a.w || a.i - b.i).map((x) => x.u), started = order.filter((u) => weight(u) > 0).length;
  const chosen = order.slice(0, Math.min(3, Math.max(2, started))), out: Option[] = [], used = new Set<string>();
  const take = (list: Option[], most: number, twice: boolean) => { for (const o of list.sort((a, b) => b.need - a.need)) { if (out.length >= DAILY || most <= 0) return; if (out.includes(o) || (!twice && used.has(o.part.id))) continue; out.push(o); used.add(o.part.id); most--; } };
  const from = (us: string[]) => options.filter((o) => us.includes(o.part.unit));
  for (const u of chosen) take(from([u]), Math.ceil(DAILY / chosen.length), false); // a fair share of each unit first
  take(from(chosen), DAILY, false); take(from(chosen), DAILY, true); take(from(order), DAILY, false); // small units need a second question per part, or help from another unit
  return shuffle(out, random).map((o) => ({ partId: o.part.id, mode: TRACKS.find((t) => t.id === o.track)!.mode }));
}
