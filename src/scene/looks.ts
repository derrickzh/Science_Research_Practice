// Turns "what is happening" (practice, explore) into a paint for each mesh.
import closeness from '../../content/closeness.json';
import groups from '../../content/groups.json';
import type { Atlas, LayerId, Part, Unit, Vec3 } from '../data/types';
import { LAYER_TINT, type Theme } from './materials';
import { partView, SHELL, type Look, type View } from './stage';


/** Target lit, everything else dim, whatever covers it faded or gone. */
export function practiceLook(part: Part, unit: Unit): Look {
  const look: Look = new Map(), fade = new Set(part.camera.fade), hide = new Set(part.camera.hide ?? []);
  for (const id of unit.solid) if (!hide.has(id)) look.set(id, { kind: fade.has(id) ? 'ghost' : 'dim' });
  for (const id of part.meshes) if (!hide.has(id)) look.set(id, { kind: 'lit' });
  return look;
}
/** Find it: the same view, but nothing gives the answer away. */
export function findLook(part: Part, unit: Unit, mark?: { target: boolean; wrong?: Part | null; cursor?: Part | null }): Look {
  const look = practiceLook(part, unit);
  for (const [id, p] of look) if (p.kind !== 'ghost') look.set(id, { kind: 'base' });
  if (mark?.cursor) for (const id of mark.cursor.meshes) if (look.has(id) && look.get(id)!.kind !== 'ghost') look.set(id, { kind: 'miss' });
  if (mark?.target) {
    for (const [id, p] of look) if (p.kind === 'base') look.set(id, { kind: 'dim' });
    for (const id of mark.wrong?.meshes ?? []) if (look.get(id)?.kind === 'dim') look.set(id, { kind: 'miss' });
    for (const id of part.meshes) if (look.has(id)) look.set(id, { kind: 'lit' });
  }
  return look;
}
/** Nothing lit and nothing faded, for questions about function where the place would give the answer away. */
export const plainLook = (unit: Unit): Look => new Map(unit.solid.map((id) => [id, { kind: 'base' }]));
/** The side a whole unit is first seen from. */
export const homeDir = (unit: Unit): Vec3 => (unit.view === 'cross-section' ? [0.25, 0.75, 0.65] : unit.layer === 'nerves' ? [0.3, 0.08, 1] : unit.layer === 'cord' ? [0.6, 0.15, 0.8] : [0.8, 0.32, 0.6]);
/** What the first picture of a unit is framed on. Nerves that run far out of a cross-section or down the trunk would make the rest tiny. */
export const homeMeshes = (atlas: Atlas, unit: Unit): string[] => {
  const own = unit.solid.filter((id) => atlas.meshes[id]?.unit === unit.id), all = own.length ? own : unit.solid;
  if (unit.view === 'cross-section') return atlas.parts.find((p) => p.id === 'white-matter-of-spinal-cord')!.meshes;
  const far = { 'cranial-nerves': /^(vagus|accessory)/, 'ventricles-meninges': /^(spinal-dura|central-canal)/ }[unit.id]; return far ? all.filter((id) => !far.test(id)) : all;
};
export interface Frame { at: Vec3; reach: number }
/** Where the parts of a unit lie on average, and how far they reach from there. */
export function frameOf(parts: Part[]): Frame {
  const at = [0, 1, 2].map((i) => parts.reduce((n, p) => n + p.camera.target[i]!, 0) / parts.length) as Vec3;
  return { at, reach: Math.max(...parts.map((p) => Math.hypot(...at.map((m, i) => m - p.camera.target[i]!)) + p.camera.radius)) };
}
const BRAIN: Frame = { at: [0, 163, -1.2], reach: 9 }, HEAD: Frame = { at: [0, 160.5, -1], reach: 10.5 }; // HEAD leaves room for what hangs below the brain
/** The wide picture that shows where a small part sits: the whole brain in outline, or the whole unit further down the body. None when the main view already shows enough. */
export function whereFrame(part: Part, unit: Unit, parts: Part[]): Frame | null {
  if (unit.view === 'cross-section') return null; // the main view is the whole section
  const f = frameOf(parts), frame = ['brachial-plexus', 'lumbosacral-plexus', 'cord-segments'].includes(unit.id) ? { at: [0, f.at[1], f.at[2]] as Vec3, reach: f.reach } : unit.layer === 'cortex' || unit.layer === 'deep' ? BRAIN : HEAD;
  return part.camera.radius < frame.reach * 0.33 ? frame : null;
}
export const whereLook = (part: Part, unit: Unit): Look => { const look = practiceLook(part, unit); if (unit.layer !== 'cortex') for (const id of SHELL) look.set(id, { kind: 'ghost' }); return look; };
/** The cut face of the cord is one picture: a tract is shown on the whole of it, unless it is tiny. */
const FACE = { target: [-0.011, 151.95, -2.469] as Vec3, radius: 0.62, zoom: 0.85, alone: true }, onFace = (part: Part) => part.unit === 'spinal-cord' && !!part.camera.hide?.length;
const tiny = (part: Part) => onFace(part) && part.camera.radius < 0.3;
const NEARER = closeness as unknown as Record<string, [number, number]>;
/** The main view of a part: the whole model with the part lit, as long as the part is then big enough. Parts that need a closer look are listed in content/closeness.json, for a wide and a tall picture (npm run closeness). A 0 there means that something always gets in the way, so the part has a close-up of its own. */
export const mainView = (part: Part): View => (onFace(part) && !tiny(part) ? { dir: part.camera.dir, ...FACE } : tiny(part) || NEARER[part.id]?.includes(0) ? { ...partView(part.camera), alone: true } : { ...partView(part.camera), zoom: NEARER[part.id] ?? 0.36 });
/** Same side as the practice view. A large part is asked for on the whole unit, a small one in a wider picture that leans toward the middle, so the target is not simply what is in the center. */
export function findView(part: Part, { at, reach }: Frame): View {
  const main = mainView(part); if (onFace(part) && !tiny(part)) return { ...main, secret: true };
  const { dir, target, radius } = part.camera; if (!main.alone && radius > reach * 0.25 && radius >= 1) return { dir, target, radius: reach * 9, secret: true };
  const far = Math.hypot(...at.map((m, i) => m - target[i]!)), off = Math.min(far * 0.45, radius < 1 ? Math.min(radius, 0.3) : Math.max(2.8, radius * 0.6)), k = far ? off / far : 0;
  return { dir, target: target.map((t, i) => t + (at[i]! - t) * k) as Vec3, radius: Math.max(radius < 1 ? 0.45 : 2.6, off + radius * 0.8), zoom: 0.9, alone: main.alone, secret: true };
}

export type Strength = 'off' | 'faint' | 'solid';
export type Layers = Record<LayerId, Strength>;
export const LAYERS: { id: LayerId; name: string; units: string[] }[] = [
  { id: 'cortex', name: 'Cortex', units: ['lobes-gyri', 'sulci'] }, { id: 'deep', name: 'Deep brain', units: ['deep-limbic'] },
  { id: 'brainstem', name: 'Brainstem and cerebellum', units: ['brainstem', 'cerebellum'] }, { id: 'cord', name: 'Spinal cord', units: ['cord-segments'] },
  { id: 'nerves', name: 'Nerves', units: ['cranial-nerves', 'brachial-plexus', 'lumbosacral-plexus'] }, { id: 'meninges', name: 'Ventricles and meninges', units: ['ventricles-meninges'] },
];
/** The unit itself is solid, with a faint outline of what surrounds it. */
export const layersFor = (unit: Unit): Layers => ({
  cortex: unit.layer === 'cord' || (unit.layer === 'nerves' && unit.id !== 'cranial-nerves') ? 'off' : 'faint', deep: 'off', brainstem: 'off', nerves: 'off', meninges: 'off',
  cord: unit.layer === 'nerves' && unit.id !== 'cranial-nerves' ? 'faint' : 'off', [unit.layer]: 'solid',
});
/** In its own layer a unit stands alone, because units of one layer can show the same place in different detail. */
const unitsIn = (l: (typeof LAYERS)[number], unit: Unit) => (l.id === unit.layer ? [unit.id] : l.units);
/** Files a set of layers needs. A faint cortex uses the light outline, so the big cortex files load only when asked for. */
export const filesFor = (layers: Layers, unit: Unit) => [...new Set(LAYERS.flatMap((l) => (layers[l.id] === 'off' ? [] : l.id === 'cortex' && layers.cortex === 'faint' ? ['shell'] : l.id === unit.layer ? unit.files : l.units)))];

export interface ExploreState { layers: Layers; selected: Part | null; focused: boolean; hidden: Set<string>; isolated: Part | null; byGroup: boolean }
export function exploreLook(atlas: Atlas, unit: Unit, s: ExploreState, theme: Theme): Look {
  const look: Look = new Map(), shell = s.layers.cortex !== 'off';
  if (s.isolated) { for (const id of s.isolated.meshes) look.set(id, { kind: s.selected?.id === s.isolated.id ? 'lit' : 'base' }); if (shell) for (const id of SHELL) look.set(id, { kind: 'ghost' }); return look; }
  for (const l of LAYERS) {
    const strength = s.layers[l.id]; if (strength === 'off') continue;
    if (l.id === 'cortex' && strength === 'faint') { for (const id of SHELL) look.set(id, { kind: 'ghost' }); continue; }
    for (const u of unitsIn(l, unit)) for (const id of atlas.units.find((x) => x.id === u)!.solid) look.set(id, strength === 'faint' ? { kind: 'ghost' } : { kind: 'base', tint: (s.byGroup && groupOf(atlas, unit, id)?.[theme]) || LAYER_TINT[theme][atlas.meshes[id]?.layer ?? 'deep'] });
  }
  if (s.focused && s.selected) { for (const id of s.selected.camera.fade) if (look.has(id)) look.set(id, { kind: 'ghost' }); for (const id of s.selected.camera.hide ?? []) look.delete(id); }
  for (const id of s.hidden) look.delete(id);
  if (s.selected && !s.selected.meshes.every((id) => s.hidden.has(id))) for (const id of s.selected.meshes) if (!(s.focused && s.selected.camera.hide?.includes(id))) look.set(id, { kind: 'lit' });
  return look;
}

// ---------- groups, from content/groups.json ----------
interface Group { name: string; under?: string[]; parts?: string[]; dark: string; light: string }
const COLORS = [['#e58fb1', '#c2557f'], ['#dfe5ec', '#77859a'], ['#6fa8ef', '#3a74c4'], ['#7fd1ae', '#2f8f69'], ['#b79cf0', '#7a57c9'], ['#6fd0dc', '#1f8797'], ['#b3a08c', '#86705a']];
const table = groups.units as Record<string, string | Omit<Group, 'dark' | 'light'>[]>;
export const groupsOf = (unit: Unit): Group[] => { const g = table[unit.id], list = typeof g === 'string' ? table[g] : g; return Array.isArray(list) ? list.map((x, i) => ({ ...x, dark: COLORS[i]![0]!, light: COLORS[i]![1]! })) : []; };
const grouped = new Map<string, Map<string, Group>>();
/** The group a mesh belongs to when a unit is colored by group. */
export function groupOf(atlas: Atlas, unit: Unit, mesh: string): Group | undefined {
  let map = grouped.get(unit.id);
  if (!map) {
    map = new Map(); const list = groupsOf(unit), sets = list.map((g) => new Set((g.parts ?? []).flatMap((id) => atlas.parts.find((p) => p.id === id)!.meshes)));
    for (const id of unit.solid) { const p = partOfMesh(atlas, id), i = list.findIndex((g, k) => sets[k]!.has(id) || (p && g.under?.some((n) => p.parentPath.includes(n) || p.name === n))); if (i >= 0) map.set(id, list[i]!); }
    grouped.set(unit.id, map);
  }
  return map.get(mesh);
}
export const legend = (atlas: Atlas, unit: Unit, theme: Theme) => { const used = new Set(unit.solid.map((id) => groupOf(atlas, unit, id))); return groupsOf(unit).filter((g) => [...used].some((u) => u?.name === g.name)).map((g) => ({ name: g.name, color: g[theme] })); };
const smallest = new Map<Atlas, Map<string, Part>>();
/** The most specific part a mesh belongs to: clicking the putamen says putamen, not lentiform nucleus. */
export function partOfMesh(atlas: Atlas, id: string): Part | null {
  let map = smallest.get(atlas);
  if (!map) { map = new Map(); for (const p of atlas.parts) for (const m of p.meshes) { const q = map.get(m); if (!q || p.meshes.length < q.meshes.length) map.set(m, p); } smallest.set(atlas, map); }
  return map.get(id) ?? null;
}

// ---------- the light model of the whole body ----------
/** Its pieces, and the unit each one stands for. */
export const BODY: { mesh: string; layer: LayerId; unit: string }[] = [
  { mesh: 'body/cortex.l', layer: 'cortex', unit: 'lobes-gyri' }, { mesh: 'body/cortex.r', layer: 'cortex', unit: 'lobes-gyri' }, { mesh: 'body/cerebellum', layer: 'brainstem', unit: 'cerebellum' }, { mesh: 'body/brainstem', layer: 'brainstem', unit: 'brainstem' },
  { mesh: 'body/spinal-cord', layer: 'cord', unit: 'cord-segments' }, { mesh: 'body/cranial-nerves', layer: 'nerves', unit: 'cranial-nerves' }, { mesh: 'body/upper-limb', layer: 'nerves', unit: 'brachial-plexus' }, { mesh: 'body/lower-limb', layer: 'nerves', unit: 'lumbosacral-plexus' }, { mesh: 'body/trunk', layer: 'nerves', unit: 'spinal-cord' },
];
export const bodyLook = (theme: Theme, lit: string | null): Look => new Map(BODY.map((b) => [b.mesh, b.unit === lit ? { kind: 'lit' } : { kind: 'base', tint: LAYER_TINT[theme][b.layer] }]));
