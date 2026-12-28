// Decides whether a typed answer names the structure on screen. Pure functions, no app state.
import type { Part } from '../data/types';

const ROMAN = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii'];
const SPELLING: [RegExp, string][] = [
  [/\bgrey\b/g, 'gray'], [/\bfibre(s?)\b/g, 'fiber$1'], [/\bcentre\b/g, 'center'], [/\bmammillary\b/g, 'mamillary'],
  [/\bcranial nerve\b/g, 'cn'], [/\bnn?\b\.?/g, 'nerve'],
];
/** Real words one letter away from an anatomical one. A typo that lands on one of these is a different answer. */
const REAL_WORDS = ['interior', 'exterior', 'internal', 'external', 'anterior', 'posterior', 'superior', 'inferior', 'medial', 'median', 'medium', 'lateral', 'literal', 'dorsal', 'ventral', 'central',
  'peroneal', 'perineal', 'abducens', 'accessory', 'ilium', 'ileum', 'mental', 'metal', 'sural', 'dural', 'rostral', 'caudal', 'radial', 'facial', 'fascial', 'tibial'];

export function normalize(text: string): string {
  let s = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  for (const [from, to] of SPELLING) s = s.replace(from, to);
  s = s.replace(/\bcn (\d{1,2})\b/g, (all, n: string) => (ROMAN[+n] ? `cn ${ROMAN[+n]}` : all));
  return s.split(' ').filter((w) => w && !['of', 'the', 'and'].includes(w)).join(' ');
}

const stripSide = (s: string) => s.replace(/^(left|right) /, '').replace(/ (left|right)$/, '');

/** Edits needed to turn a into b, counting a swap of neighbors as one. Stops early above `max`. */
export function distance(a: string, b: string, max = 3): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [], prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2]! + 1);
      row.push(d);
    }
    if (Math.min(...row) > max) return max + 1;
    prev2 = prev; prev = row;
  }
  return prev[b.length]!;
}

export type Verdict =
  | { kind: 'right'; typo: boolean; spelling: string }
  | { kind: 'other'; part: Part }   // the answer is a different structure's name
  | { kind: 'near' }                // right idea, spelling too far off to accept
  | { kind: 'wrong' };

const MIN_TYPO_LENGTH = 7;

export function makeJudge(parts: Part[]) {
  const names = new Map(parts.map((p) => [p.id, [p.name, ...p.synonyms].map((n) => ({ text: n, key: normalize(n) }))]));
  const vocabulary = new Set(REAL_WORDS), byKey = new Map<string, Part[]>();
  for (const p of parts) for (const n of names.get(p.id)!) { byKey.set(n.key, [...(byKey.get(n.key) ?? []), p]); for (const w of n.key.split(' ')) vocabulary.add(w); }

  /** Is `typed` a small slip for `key`, and not a different real term? Direction words, numbers and short words must be exact. */
  const slipOf = (typed: string, key: string, own: Set<string>, max: number) => {
    if (typed.replace(/ /g, '') === key.replace(/ /g, '')) return true;
    const a = typed.split(' '), b = key.split(' ');
    if (a.length !== b.length || distance(typed, key, max) > max) return false;
    return a.every((w, i) => { const t = b[i]!; if (w === t) return true; if (/\d/.test(w + t) || t.length < 4) return false; return !vocabulary.has(w) || (own.has(w) && own.has(t)); });
  };

  const judge = (text: string, target: Part): Verdict => {
    const typed = stripSide(normalize(text)), mine = names.get(target.id)!;
    if (!typed) return { kind: 'wrong' };
    const exact = mine.find((n) => n.key === typed);
    if (exact) return { kind: 'right', typo: false, spelling: exact.text };
    const same = byKey.get(typed) ?? [], other = same.find((p) => p.unit === target.unit) ?? same[0];
    if (other) return { kind: 'other', part: other };
    const own = new Set(mine.flatMap((n) => n.key.split(' ')));
    const slip = mine.find((n) => n.key.length >= MIN_TYPO_LENGTH && slipOf(typed, n.key, own, 1));
    if (slip) {
      const rival = parts.find((p) => p.id !== target.id && names.get(p.id)!.some((n) => distance(typed, n.key, 1) <= 1 && !mine.some((m) => m.key === n.key)));
      if (!rival) return { kind: 'right', typo: true, spelling: slip.text };
    }
    if (mine.some((n) => n.key.length >= 5 && slipOf(typed, n.key, own, 2))) return { kind: 'near' };
    return { kind: 'wrong' };
  };

  /** True when the text is a full accepted name and typing on could not lead to another one. Used to move on without Enter. Short names and abbreviations wait for Enter, or the start of a wrong answer could pass (“ac” of accumbens for the anterior commissure, or “accessory n” of accessory nucleus for the accessory nerve). */
  const complete = (text: string, target: Part) => {
    const typed = normalize(text), keys = names.get(target.id)!.map((n) => n.key);
    return typed.length >= 5 && !/\bnn?$/i.test(text.trim()) && keys.includes(typed) && !keys.some((k) => k !== typed && k.startsWith(typed)) && !parts.some((p) => p.id !== target.id && names.get(p.id)!.some((n) => n.key !== typed && n.key.startsWith(typed)));
  };

  return { judge, complete, names };
}
export type Judge = ReturnType<typeof makeJudge>;
