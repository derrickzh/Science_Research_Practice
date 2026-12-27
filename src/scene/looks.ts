// Turns "what is happening" (practice, explore) into a paint for each mesh.
import type { Atlas, LayerId, MeshInfo, Part, Unit, Vec3 } from '../data/types';
import { LAYER_TINT, type Paint, type Theme } from './materials';
import { SHELL, type Look, type View } from './stage';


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
/** The whole unit from its best side. */
export const HOME_VIEW: View = { dir: [0.8, 0.32, 0.6], target: [0, 162.3, -0.4], radius: 7.2, zoom: 0.95 };
const MIDDLE: Vec3 = [0, 162.3, -0.4];
/** Same side as the practice view, but wider and framed toward the middle of the brain, so the target is not simply what is in the center. */
export function findView(part: Part): View {
  const { dir, target, radius } = part.camera, k = 0.45, to = target.map((t, i) => t + (MIDDLE[i]! - t) * k) as Vec3;
  const off = Math.hypot(...target.map((t, i) => t - to[i]!));
  return { dir, target: to, radius: Math.max(2.6, off + radius * 0.8), zoom: 0.72 };
}

export type Strength = 'off' | 'faint' | 'solid';
export type Layers = Record<LayerId, Strength>;
export const LAYERS: { id: LayerId; name: string; units: string[] }[] = [
  { id: 'cortex', name: 'Cortex', units: ['lobes-gyri', 'sulci'] }, { id: 'deep', name: 'Deep brain', units: ['deep-limbic'] },
  { id: 'brainstem', name: 'Brainstem and cerebellum', units: ['brainstem', 'cerebellum'] }, { id: 'cord', name: 'Spinal cord', units: ['spinal-cord'] },
  { id: 'nerves', name: 'Nerves', units: ['cranial-nerves', 'brachial-plexus', 'lumbosacral-plexus'] }, { id: 'meninges', name: 'Ventricles and meninges', units: ['ventricles-meninges'] },
];
export const DEFAULT_LAYERS: Layers = { cortex: 'faint', deep: 'solid', brainstem: 'off', cord: 'off', nerves: 'off', meninges: 'off' };
/** Files a set of layers needs. A faint cortex uses the light outline, so the big cortex files load only when asked for. */
export const filesFor = (layers: Layers) => LAYERS.flatMap((l) => (layers[l.id] === 'off' ? [] : l.id === 'cortex' && layers.cortex === 'faint' ? ['shell'] : l.units));

export interface ExploreState { layers: Layers; selected: Part | null; focused: boolean; hidden: Set<string>; isolated: Part | null; byGroup: boolean }
export function exploreLook(atlas: Atlas, s: ExploreState, theme: Theme): Look {
  const look: Look = new Map();
  if (s.isolated) { for (const id of s.isolated.meshes) look.set(id, { kind: s.selected?.id === s.isolated.id ? 'lit' : 'base' }); for (const id of SHELL) look.set(id, { kind: 'ghost' }); return look; }
  for (const l of LAYERS) {
    const strength = s.layers[l.id]; if (strength === 'off') continue;
    if (l.id === 'cortex' && strength === 'faint') { for (const id of SHELL) look.set(id, { kind: 'ghost' }); continue; }
    for (const u of l.units) for (const id of atlas.units.find((x) => x.id === u)!.solid) look.set(id, strength === 'faint' ? { kind: 'ghost' } : { kind: 'base', tint: s.byGroup ? groupTint(atlas, id, theme) : LAYER_TINT[theme][atlas.meshes[id]?.layer ?? 'deep'] });
  }
  if (s.focused && s.selected) { for (const id of s.selected.camera.fade) if (look.has(id)) look.set(id, { kind: 'ghost' }); for (const id of s.selected.camera.hide ?? []) look.delete(id); }
  for (const id of s.hidden) look.delete(id);
  if (s.selected && !s.selected.meshes.every((id) => s.hidden.has(id))) for (const id of s.selected.meshes) if (!(s.focused && s.selected.camera.hide?.includes(id))) look.set(id, { kind: 'lit' });
  return look;
}

// ---------- groups, taken from the anatomy tree ----------
const GROUPS: { name: string; test: (path: string[], name: string) => boolean; dark: string; light: string }[] = [
  { name: 'Hypothalamus and pituitary', test: (p, n) => p.includes('Hypothalamus') || n === 'Hypothalamus', dark: '#e58fb1', light: '#c2557f' },
  { name: 'White matter', test: (p, n) => p.some((x) => x.startsWith('White matter')) || n.startsWith('White matter'), dark: '#dfe5ec', light: '#77859a' },
  { name: 'Corpus striatum', test: (p) => p.includes('Corpus striatum'), dark: '#6fa8ef', light: '#3a74c4' },
  { name: 'Limbic lobe and amygdala', test: (p) => p.includes('Limbic lobe') || p.includes('Basal forebrain'), dark: '#7fd1ae', light: '#2f8f69' },
  { name: 'Diencephalon', test: (p) => p.includes('Diencephalon'), dark: '#b79cf0', light: '#7a57c9' },
];
export const groupOf = (p: Pick<Part, 'parentPath' | 'name'>) => GROUPS.find((g) => g.test(p.parentPath, p.name));
export const legend = (theme: Theme) => GROUPS.map((g) => ({ name: g.name, color: g[theme] }));
const smallest = new Map<Atlas, Map<string, Part>>();
/** The most specific part a mesh belongs to: clicking the putamen says putamen, not lentiform nucleus. */
export function partOfMesh(atlas: Atlas, id: string): Part | null {
  let map = smallest.get(atlas);
  if (!map) { map = new Map(); for (const p of atlas.parts) for (const m of p.meshes) { const q = map.get(m); if (!q || p.meshes.length < q.meshes.length) map.set(m, p); } smallest.set(atlas, map); }
  return map.get(id) ?? null;
}
const groupTint = (atlas: Atlas, id: string, theme: Theme): Paint['tint'] => { const p = partOfMesh(atlas, id), g = p && groupOf(p); return g ? g[theme] : LAYER_TINT[theme][(atlas.meshes[id] as MeshInfo | undefined)?.layer ?? 'deep']; };
