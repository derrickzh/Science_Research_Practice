export type Level = 1 | 2 | 3;
export type LayerId = 'cortex' | 'deep' | 'brainstem' | 'cord' | 'nerves' | 'meninges';
export type Mode = 'type' | 'find' | 'test';
export type Vec3 = [number, number, number];

export interface PartCamera { target: Vec3; radius: number; dir: Vec3; fade: string[]; hide?: string[] }
export interface Part {
  id: string; name: string; synonyms: string[]; level: Level; unit: string; side: 'paired' | 'midline';
  parentPath: string[]; sources: string[]; meshes: string[]; camera: PartCamera; note?: string; thin?: boolean;
  terms: { code: string; list: string; latin: string }[];
}
export interface Unit { id: string; order: number; title: string; layer: LayerId; files: string[]; solid: string[] }
export interface MeshInfo { unit: string; side: 'l' | 'r' | 'm'; source: string; layer: LayerId }
export interface Atlas { units: Unit[]; parts: Part[]; meshes: Record<string, MeshInfo> }
export interface Card { what: string; does: string; link: string; sources: { title: string; url: string }[]; verified: boolean }

export const LEVELS: { id: Level; name: string; hint: string }[] = [
  { id: 1, name: 'Basics', hint: 'intro course' },
  { id: 2, name: 'Detailed', hint: 'lab practical' },
  { id: 3, name: 'Advanced', hint: 'med school' },
];
export const MODES: { id: Mode; name: string; line: string }[] = [
  { id: 'type', name: 'Type it', line: 'The name is shown faintly. Type over it.' },
  { id: 'find', name: 'Find it', line: 'You get a name. Click the structure.' },
  { id: 'test', name: 'Test it', line: 'First letter only. Name it from memory.' },
];
