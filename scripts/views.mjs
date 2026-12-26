// Picks a camera direction per part and lists the meshes that must fade for it to be seen.
import { parentPort, workerData } from 'node:worker_threads';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const DIRS = [];
for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) DIRS.push(new THREE.Vector3(x, y, z).normalize());

/** One BVH over all context meshes; faces map back to mesh ids. */
export function buildScene(meshes) {
  const pos = [], idx = [], owner = []; let o = 0;
  for (const m of meshes) {
    for (const v of m.geo.pos) pos.push(v);
    for (const i of m.geo.idx) idx.push(i + o);
    for (let t = 0; t < m.geo.idx.length / 3; t++) owner.push(m.id);
    o += m.geo.pos.length / 3;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  const bvh = new MeshBVH(g, { indirect: true });
  return { bvh, owner };
}

function samples(meshes, n) {
  const tris = [], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); let total = 0;
  for (const { geo: { pos, idx } } of meshes) for (let i = 0; i < idx.length; i += 3) {
    A.fromArray(pos, idx[i] * 3); B.fromArray(pos, idx[i + 1] * 3); C.fromArray(pos, idx[i + 2] * 3);
    const nrm = new THREE.Vector3().crossVectors(B.clone().sub(A), C.clone().sub(A)); const area = nrm.length() / 2;
    if (!area) continue;
    total += area; tris.push({ at: total, p: A.clone().add(B).add(C).divideScalar(3), n: nrm.normalize() });
  }
  const out = []; let k = 0;
  for (let i = 0; i < n; i++) { const r = ((i + 0.5) / n) * total; while (tris[k].at < r) k++; out.push(tris[k]); }
  return { pts: out, area: total };
}

export function findView(target, scene, { dirs = DIRS, prefer = [], core = [], ignore = [], n = 260 } = {}) {
  const own = new Set(target.map((m) => m.id));
  const s = samples(target, n);
  const blockers = (p, d) => {
    const hits = scene.bvh.raycast(new THREE.Ray(p.clone().addScaledVector(d, 0.02), d), THREE.DoubleSide);
    return new Set(hits.map((h) => scene.owner[h.faceIndex]).filter((id) => !own.has(id) && !ignore.includes(id)));
  };
  let best = null;
  for (const d of dirs) {
    let sil = 0, vis = 0, stuck = 0; const rows = [];
    for (const { p, n: nn } of s.pts) {
      const w = nn.dot(d); if (w <= 0.05) continue;
      const b = blockers(p, d); sil += w; if (!b.size) vis += w; rows.push([w, b]);
      if (core.some((c) => b.has(c))) stuck += w; // behind something that never fades
    }
    if (!sil) continue;
    const bonus = (d.y < -0.3 ? 0.7 : 1) + 0.45 * Math.max(0, ...prefer.map((q) => q.dot(d) - 0.7)) / 0.3;
    const score = (vis + 0.125 * (sil - vis - stuck)) * bonus;
    if (!best || score > best.score) best = { score, d, sil, vis, rows };
  }
  // Greedily fade whatever hides the most, until 85% is clear.
  const hide = []; let vis = best.vis;
  while (vis / best.sil < 0.85) {
    const gain = new Map();
    for (const [w, b] of best.rows) for (const id of b) if (!hide.includes(id) && !core.includes(id)) gain.set(id, (gain.get(id) ?? 0) + w / b.size);
    const top = [...gain].sort((a, b) => b[1] - a[1])[0];
    if (!top) break;
    hide.push(top[0]);
    vis = best.rows.reduce((t, [w, b]) => t + ([...b].every((id) => hide.includes(id)) ? w : 0), 0);
  }
  return { dir: best.d.toArray().map((v) => +v.toFixed(3)), clear: +(best.vis / best.sil).toFixed(2), clearAfterFade: +(vis / best.sil).toFixed(2), fade: hide };
}

if (parentPort) {
  const { meshes, solid, jobs, core } = workerData, byId = new Map(meshes.map((m) => [m.id, m])), scene = buildScene(solid.map((i) => byId.get(i)));
  parentPort.postMessage(jobs.map((j) => ({ id: j.id, view: findView(j.targets.map((i) => byId.get(i)), scene, { core: j.noCore ? [] : core, ignore: j.noCore ? core : [], prefer: j.prefer.map((v) => new THREE.Vector3(...v)), ...(j.dirs ? { dirs: j.dirs.map((v) => new THREE.Vector3(...v).normalize()) } : {}) }) })));
}
