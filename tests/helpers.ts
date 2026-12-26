import fs from 'node:fs';
import type { Atlas, Part } from '../src/data/types';
export const atlas: Atlas = JSON.parse(fs.readFileSync('public/assets/parts.json', 'utf8'));
export const part = (id: string): Part => { const p = atlas.parts.find((q) => q.id === id); if (!p) throw new Error(`no part ${id}`); return p; };
export const byName = (name: string): Part => { const p = atlas.parts.find((q) => q.name === name); if (!p) throw new Error(`no part ${name}`); return p; };
export const deep = atlas.parts.filter((p) => p.unit === 'deep-limbic');
export const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
