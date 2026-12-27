export type Level = 1 | 2 | 3;
export type LayerId = 'cortex' | 'deep' | 'brainstem' | 'cord' | 'nerves' | 'meninges';
export type Mode = 'type' | 'cards' | 'find' | 'quiz' | 'test' | 'match';
export type Vec3 = [number, number, number];

export interface PartCamera { target: Vec3; radius: number; dir: Vec3; fade: string[]; hide?: string[] }
export interface Part {
  id: string; name: string; synonyms: string[]; level: Level; unit: string; side: 'paired' | 'midline';
  parentPath: string[]; sources: string[]; meshes: string[]; camera: PartCamera; note?: string; thin?: boolean;
  terms: { code: string; list: string; latin: string }[];
}
export interface Unit { id: string; order: number; title: string; layer: LayerId; files: string[]; solid: string[]; view: string | null }
export interface MeshInfo { unit: string; side: 'l' | 'r' | 'm'; source: string; layer: LayerId }
export interface Atlas { units: Unit[]; parts: Part[]; meshes: Record<string, MeshInfo> }
/** A short function line for quizzes. `fits` lists other structures it could also describe, so they are never offered as wrong answers. */
export interface Clue { text: string; fits: string[] }
/** `role`: what it does. `harm`: what happens when it is damaged. No clues means it is left out of the function steps. */
export interface Card { what: string; does: string; link: string; clues?: { role: Clue; harm?: Clue }; sources: { title: string; url: string }[]; verified: boolean }

export const LEVELS: { id: Level; name: string; hint: string }[] = [
  { id: 1, name: 'Basics', hint: 'intro course' },
  { id: 2, name: 'Detailed', hint: 'lab practical' },
  { id: 3, name: 'Advanced', hint: 'med school' },
];
export const MODES: { id: Mode; name: string; line: string; about: 'place' | 'function' }[] = [
  { id: 'type', name: 'Fill it in', about: 'place', line: 'A region lights up. Fill in its name.' },
  { id: 'cards', name: 'Flashcards', about: 'function', line: 'Learn what each part does.' },
  { id: 'find', name: 'Find it', about: 'place', line: 'You get a name. Click the structure.' },
  { id: 'quiz', name: 'Function quiz', about: 'function', line: 'Choose the answer, later type it.' },
  { id: 'test', name: 'Test it', about: 'place', line: 'Name it from its first letter.' },
  { id: 'match', name: 'Match', about: 'function', line: 'Pair names and functions, timed.' },
];
