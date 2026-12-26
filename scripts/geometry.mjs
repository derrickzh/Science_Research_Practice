// Pure geometry helpers: weld, simplify, cut-and-cap, normals.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
await MeshoptSimplifier.ready;

/** Weld by position (cm). Returns indexed geometry with degenerate triangles removed. */
export function weld(positions, eps = 1e-3) {
  const map = new Map(), out = [], idx = [];
  const n = positions.length / 3, ids = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
    const k = `${Math.round(x / eps)},${Math.round(y / eps)},${Math.round(z / eps)}`;
    let id = map.get(k);
    if (id === undefined) { id = out.length / 3; map.set(k, id); out.push(x, y, z); }
    ids[i] = id;
  }
  const seen = new Set();
  for (let i = 0; i < n; i += 3) {
    const [a, b, c] = [ids[i], ids[i + 1], ids[i + 2]];
    if (a === b || b === c || a === c) continue;
    const k = [a, b, c].sort((p, q) => p - q).join();
    if (seen.has(k)) continue; // exact duplicate faces (the source has a few)
    seen.add(k); idx.push(a, b, c);
  }
  return { pos: new Float32Array(out), idx: new Uint32Array(idx) };
}

/** Like weld, but keeps the source's own normals. Vertices that share a position keep it exactly, so seams stay closed. */
export function weldWithNormals(positions, normals, eps = 1e-3) {
  const at = new Map(), map = new Map(), pos = [], nor = [], idx = [], n = positions.length / 3, ids = new Uint32Array(n), pid = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const v = [0, 1, 2].map((j) => positions[i * 3 + j]), m = [0, 1, 2].map((j) => normals[i * 3 + j]);
    const pk = v.map((x) => Math.round(x / eps)).join();
    if (!at.has(pk)) at.set(pk, { v, id: at.size });
    const spot = at.get(pk); pid[i] = spot.id;
    const k = `${spot.id}|${m.map((x) => Math.round(x * 3)).join()}`;
    let id = map.get(k);
    if (id === undefined) { id = map.size; map.set(k, id); pos.push(...spot.v); nor.push(...m); }
    ids[i] = id;
  }
  const seen = new Set();
  for (let i = 0; i < n; i += 3) {
    const q = [pid[i], pid[i + 1], pid[i + 2]]; if (new Set(q).size < 3) continue;
    const k = q.sort((a, b) => a - b).join(); if (seen.has(k)) continue; seen.add(k); idx.push(ids[i], ids[i + 1], ids[i + 2]);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) };
}

/** Quadric simplification with an absolute error cap in cm. Never goes below `floor` triangles. */
export function simplify(g, { ratio, error, floor }, lockBorder = false) {
  const tris = g.idx.length / 3;
  const target = Math.max(floor, Math.round(tris * ratio));
  if (tris <= target) return g;
  const flags = ['ErrorAbsolute', ...(lockBorder ? ['LockBorder'] : [])];
  const [idx] = g.nor
    ? MeshoptSimplifier.simplifyWithAttributes(g.idx, g.pos, 3, g.nor, 3, [0.02, 0.02, 0.02], null, target * 3, error, flags)
    : MeshoptSimplifier.simplify(g.idx, g.pos, 3, target * 3, error, flags);
  return compact({ ...g, idx });
}

export function compact({ pos, nor, idx }) {
  const remap = new Map(), out = [], on = [], ni = new Uint32Array(idx.length);
  idx.forEach((v, i) => {
    let r = remap.get(v);
    if (r === undefined) { r = remap.size; remap.set(v, r); out.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); if (nor) on.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); }
    ni[i] = r;
  });
  return { pos: new Float32Array(out), ...(nor ? { nor: new Float32Array(on) } : {}), idx: ni };
}

/** Keep the part below y = h and close the cut with flat caps, so tubes read as solid. */
export function cutAndCap({ pos, idx }, h) {
  const P = Array.from(pos), out = [], cutPts = new Map(), adj = new Map();
  const link = (a, b) => { for (const [x, y] of [[a, b], [b, a]]) { if (!adj.has(x)) adj.set(x, new Set()); adj.get(x).add(y); } };
  const cut = (a, b) => {
    const k = a < b ? `${a}_${b}` : `${b}_${a}`;
    if (cutPts.has(k)) return cutPts.get(k);
    const [l, u] = a < b ? [a, b] : [b, a];
    const t = (h - P[l * 3 + 1]) / (P[u * 3 + 1] - P[l * 3 + 1]);
    const id = P.length / 3;
    for (let j = 0; j < 3; j++) P.push(j === 1 ? h : P[l * 3 + j] + t * (P[u * 3 + j] - P[l * 3 + j]));
    cutPts.set(k, id); return id;
  };
  for (let i = 0; i < idx.length; i += 3) {
    let t = [idx[i], idx[i + 1], idx[i + 2]];
    const up = t.map((v) => P[v * 3 + 1] > h);
    const n = up.filter(Boolean).length;
    if (n === 0) { out.push(...t); continue; }
    if (n === 3) continue;
    while (n === 1 ? !(P[t[0] * 3 + 1] > h) : P[t[0] * 3 + 1] > h) t = [t[1], t[2], t[0]]; // odd one out first
    const [a, b, c] = t, ab = cut(a, b), ac = cut(a, c);
    if (n === 1) { out.push(ab, b, c, ab, c, ac); link(ab, ac); } else { out.push(a, ab, ac); link(ac, ab); }
  }
  // Chain the cut segments into loops. Undirected, because some source faces are wound the wrong way.
  // Dead-end spurs come from stray internal faces on the source midline: prune them first.
  for (let ends = [...adj.keys()]; ends.length;) {
    const v = ends.pop(); const nb = adj.get(v);
    if (nb?.size !== 1) continue;
    const [q] = nb; adj.delete(v); adj.get(q).delete(v); ends.push(q);
  }
  for (const [v, nb] of adj) if (!nb.size) adj.delete(v);
  const loops = [], used = new Set();
  let open = 0;
  for (const s of adj.keys()) {
    if (used.has(s)) continue;
    const loop = []; let v = s;
    while (v !== undefined) { used.add(v); loop.push(v); v = [...adj.get(v)].find((q) => !used.has(q)); }
    if (loop.length < 3) continue;
    loops.push(loop);
    if (!adj.get(loop.at(-1)).has(s)) open += Math.hypot(P[s * 3] - P[loop.at(-1) * 3], P[s * 3 + 2] - P[loop.at(-1) * 3 + 2]) > 0.02 ? 1 : 0;
  }
  const v2 = (v) => new THREE.Vector2(P[v * 3], P[v * 3 + 2]);
  const L = loops.map((l) => ({ l, p: l.map(v2) })).map((o) => ({ ...o, area: Math.abs(THREE.ShapeUtils.area(o.p)) })).sort((a, b) => b.area - a.area);
  const inside = (pt, poly) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++)
      if (poly[i].y > pt.y !== poly[j].y > pt.y && pt.x < ((poly[j].x - poly[i].x) * (pt.y - poly[i].y)) / (poly[j].y - poly[i].y) + poly[i].x) c = !c;
    return c;
  };
  const outers = [];
  for (const o of L) {
    const host = outers.find((q) => inside(o.p[0], q.p));
    if (host) host.holes.push(o); else outers.push({ ...o, holes: [] });
  }
  let caps = 0;
  for (const o of outers) {
    const all = [...o.l, ...o.holes.flatMap((q) => q.l)];
    // Separate cap vertices, so the rim keeps a hard edge.
    const base = P.length / 3;
    all.forEach((v) => P.push(P[v * 3], h, P[v * 3 + 2]));
    const contour = o.l.map(v2), holes = o.holes.map((q) => q.l.map(v2));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, holes)) {
      const [A, B, C] = [a, b, c].map((i) => v2(all[i]));
      const ny = (B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y);
      out.push(base + a, ...(ny > 0 ? [base + b, base + c] : [base + c, base + b])); caps++;
    }
  }
  return { geo: compact({ pos: new Float32Array(P), idx: new Uint32Array(out) }), loops: loops.length, open, caps };
}

/** Smooth normals that split where faces meet at more than `deg`. */
export function creaseNormals({ pos, idx }, deg = 55) {
  const cos = Math.cos((deg * Math.PI) / 180), nt = idx.length / 3;
  const fn = new Float32Array(nt * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const byVert = Array.from({ length: pos.length / 3 }, () => []);
  for (let t = 0; t < nt; t++) {
    a.fromArray(pos, idx[t * 3] * 3); b.fromArray(pos, idx[t * 3 + 1] * 3); c.fromArray(pos, idx[t * 3 + 2] * 3);
    b.sub(a); c.sub(a); b.cross(c).toArray(fn, t * 3); // length = 2 x area, so sums are area weighted
    for (let j = 0; j < 3; j++) byVert[idx[t * 3 + j]].push(t);
  }
  const len = (t) => Math.hypot(fn[t * 3], fn[t * 3 + 1], fn[t * 3 + 2]) || 1;
  const P = [], N = [], I = new Uint32Array(idx.length), map = new Map();
  for (let t = 0; t < nt; t++) for (let j = 0; j < 3; j++) {
    const v = idx[t * 3 + j]; let x = 0, y = 0, z = 0; const lt = len(t);
    for (const q of byVert[v]) {
      const d = (fn[q * 3] * fn[t * 3] + fn[q * 3 + 1] * fn[t * 3 + 1] + fn[q * 3 + 2] * fn[t * 3 + 2]) / (lt * len(q));
      if (d >= cos || q === t) { x += fn[q * 3]; y += fn[q * 3 + 1]; z += fn[q * 3 + 2]; }
    }
    const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    const k = `${v},${Math.round(x * 40)},${Math.round(y * 40)},${Math.round(z * 40)}`;
    let id = map.get(k);
    if (id === undefined) { id = map.size; map.set(k, id); P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); N.push(x, y, z); }
    I[t * 3 + j] = id;
  }
  return { pos: new Float32Array(P), nor: new Float32Array(N), idx: I };
}

export function mergeGeos(list) {
  const pos = [], nor = [], idx = [], all = list.every((g) => g.nor); let o = 0;
  for (const g of list) { for (const p of g.pos) pos.push(p); if (all) for (const q of g.nor) nor.push(q); for (const i of g.idx) idx.push(i + o); o += g.pos.length / 3; }
  return { pos: new Float32Array(pos), ...(all ? { nor: new Float32Array(nor) } : {}), idx: new Uint32Array(idx) };
}
