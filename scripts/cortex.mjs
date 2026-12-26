// Cerebral cortex from "Brain for Blender" (A. Winkler, CC BY-SA 3.0): both real hemispheres, all 75 Destrieux regions.
// Z-Anatomy's own cortex is an edited copy of the left one, mirrored, with regions missing.
import fs from 'node:fs'; import path from 'node:path';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { MeshoptSimplifier } from 'meshoptimizer';
import { simplify, weldWithNormals } from './geometry.mjs';

const SPLIT_EDGE = 0.25; // cm
const DIR = 'raw/cortex';
const files = (dir) => fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.obj')).map((f) => path.join(dir, f));
const readObj = (f) => {
  const v = [], t = [];
  for (const l of fs.readFileSync(f, 'utf8').split('\n')) { if (l[0] === 'v' && l[1] === ' ') { const [, a, b, c] = l.split(' '); v.push(+a, +b, +c); } else if (l[0] === 'f') t.push(...l.trim().split(/\s+/).slice(1).map((s) => parseInt(s) - 1)); }
  return { v, t };
};

/** One hemisphere as a single welded surface, with a region number per triangle. mix 0 = pial, 1 = white surface. */
function hemisphere(h) {
  const all = files(DIR), names = [], pial = [], white = [], idx = [], lab = [], at = new Map();
  for (const f of all.filter((x) => path.basename(x).startsWith(`${h}.pial.`)).sort()) {
    const name = path.basename(f, '.obj').split('Destrieux.')[1], w = all.find((x) => path.basename(x) === path.basename(f).replace('.pial.', '.white.'));
    const a = readObj(f), b = readObj(w); if (a.v.length !== b.v.length || a.t.length !== b.t.length) throw new Error(`${name}: pial and white do not correspond`);
    const map = []; for (let i = 0; i < a.v.length; i += 3) { const k = `${a.v[i]},${a.v[i + 1]},${a.v[i + 2]}`; let id = at.get(k); if (id === undefined) { id = at.size; at.set(k, id); pial.push(a.v[i], a.v[i + 1], a.v[i + 2]); white.push(b.v[i], b.v[i + 1], b.v[i + 2]); } map.push(id); }
    for (let i = 0; i < a.t.length; i += 3) { const q = [0, 1, 2].map((j) => map[a.t[i + j]]); if (new Set(q).size < 3) continue; idx.push(...q); lab.push(names.length); }
    names.push(name);
  }
  // The published split leaves a zero-width sliver wherever one border face meets two. Close them, or the surface tears when simplified.
  const N = at.size, key = (a, b) => a * N + b, dir = new Set(); for (let i = 0; i < idx.length; i += 3) for (let j = 0; j < 3; j++) dir.add(key(idx[i + j], idx[i + ((j + 1) % 3)]));
  const next = new Map(), owner = new Map();
  for (let i = 0; i < idx.length; i++) { const a = idx[i], b = idx[i - (i % 3) + ((i + 1) % 3)]; if (!dir.has(key(b, a))) { (next.get(b) ?? next.set(b, []).get(b)).push(a); owner.set(key(b, a), lab[Math.floor(i / 3)]); } }
  let open = [...next.values()].reduce((t, l) => t + l.length, 0);
  const d = (a, b) => Math.hypot(...[0, 1, 2].map((j) => pial[a * 3 + j] - pial[b * 3 + j])), slivers = [];
  for (const [a, bs] of next) for (const b of bs) for (const c of next.get(b) ?? []) if (a < b && a < c && next.get(c)?.includes(a)) { const l = [d(a, b), d(b, c), d(c, a)]; slivers.push({ v: [a, b, c], flat: l[0] + l[1] + l[2] - 2 * Math.max(...l) }); } // 0 = perfectly flat
  slivers.sort((x, y) => x.flat - y.flat);
  for (const { v: [a, b, c] } of slivers) { const e = [key(a, b), key(b, c), key(c, a)]; if (!e.every((k) => owner.has(k))) continue; idx.push(a, b, c); lab.push(owner.get(e[0])); e.forEach((k) => owner.delete(k)); open -= 3; }
  if (open) throw new Error(`${h}: ${open} open edges left in the cortex`);
  return { names, pial, white, idx: new Uint32Array(idx), lab };
}

// Affine fit of the source space (mm, x right, y front, z up) to the body (cm, x left, y up, z front), rows = source axes.
// Found by matching nine left-side regions to Z-Anatomy's copy: median distance 1.2 mm.
export const FIT = JSON.parse(fs.readFileSync('content/cortex-fit.json'));
const place = (src, side, out = new Float32Array(src.length)) => {
  const M = FIT.matrix, s = side === 'r' ? -1 : 1; // the right half uses the mirrored fit, so both halves meet the body's midline
  for (let i = 0; i < src.length; i += 3) { const p = [src[i] * s, src[i + 1], src[i + 2], 1]; for (let j = 0; j < 3; j++) out[i + j] = (p[0] * M[0][j] + p[1] * M[1][j] + p[2] * M[2][j] + M[3][j]) * (j === 0 ? s : 1); out[i] += s * FIT.gap; }
  return out;
};
const smooth = (pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); return g; };

/** Returns [{ region, side, geo, before }] plus the white matter of each half. */
export function loadCortex({ tris, whiteTris }) {
  const out = [];
  for (const [h, side] of [['lh', 'l'], ['rh', 'r']]) {
    const H = hemisphere(h), mid = place(H.pial.map((v, i) => v * (1 - FIT.mix) + H.white[i] * FIT.mix), side), n = mid.length / 3;
    const g = smooth(mid, H.idx), nor = g.attributes.normal.array;
    // Region codes go in as extra attributes, so collapses prefer to keep region borders where they are.
    const code = H.names.map((_, i) => [0.5, 0.33, 0.71].map((k) => (i * k * 1.618) % 1)), attr = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) attr.set(nor.subarray(i * 3, i * 3 + 3), i * 6);
    H.lab.forEach((l, t) => { for (let j = 0; j < 3; j++) attr.set(code[l], H.idx[t * 3 + j] * 6 + 3); });
    const bvh = new MeshBVH(g.clone(), { indirect: true }); // before simplification: the reference for region labels
    const [idx] = MeshoptSimplifier.simplifyWithAttributes(H.idx, mid, 3, attr, 6, [0.03, 0.03, 0.03, 0.1, 0.1, 0.1], null, tris * 3, 0.5, ['ErrorAbsolute']);
    // Label each kept triangle from the full surface. Long triangles that straddle a border are quartered first, so borders don't look saw-toothed.
    const by = H.names.map(() => ({ pos: [], nor: [] })), c = new THREE.Vector3(), hit = {}, vert = (i) => ({ p: new THREE.Vector3().fromArray(mid, i * 3), n: new THREE.Vector3().fromArray(nor, i * 3) });
    const label = (t) => { c.set(0, 0, 0); t.forEach((v) => c.add(v.p)); bvh.closestPointToPoint(c.divideScalar(3), hit); return H.lab[hit.faceIndex]; };
    const half = (a, b) => ({ p: a.p.clone().add(b.p).multiplyScalar(0.5), n: a.n.clone().add(b.n).normalize() });
    const add = (t, depth) => {
      const [x, y, z] = t, l = label(t), long = Math.max(x.p.distanceTo(y.p), y.p.distanceTo(z.p), z.p.distanceTo(x.p));
      if (depth && long > SPLIT_EDGE) { const xy = half(x, y), yz = half(y, z), zx = half(z, x), q = [[x, xy, zx], [xy, y, yz], [zx, yz, z], [xy, yz, zx]]; if (q.some((k) => label(k) !== l)) return q.forEach((k) => add(k, depth - 1)); }
      for (const v of t) { by[l].pos.push(...v.p); by[l].nor.push(...v.n); }
    };
    for (let i = 0; i < idx.length; i += 3) add([vert(idx[i]), vert(idx[i + 1]), vert(idx[i + 2])], 2);
    const count = H.names.map((_, i) => H.lab.reduce((t, l) => t + (l === i), 0));
    H.names.forEach((region, i) => { if (!by[i].pos.length) throw new Error(`region ${region} vanished`); out.push({ region, side, before: count[i], geo: weldWithNormals(by[i].pos, by[i].nor, 1e-4) }); });
    const wp = place(H.white, side), wg = smooth(wp, H.idx);
    out.push({ region: 'White matter of telencephalon', side, before: H.lab.length, geo: simplify({ pos: wp, nor: wg.attributes.normal.array, idx: H.idx }, { ratio: whiteTris / H.lab.length, error: 0.3, floor: 500 }) });
  }
  return out;
}
