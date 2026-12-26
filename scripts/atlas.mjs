// Structures cut straight from scan-based atlases in the standard MNI space, then warped into the main brain.
// Allen human brain (0.5 mm), MASSP 2.0 (7 T, 50 people), the Diedrichsen cerebellar atlas, the HCP1065 and HCP842 fiber paths and the Harvard arousal network atlas.
import fs from 'node:fs'; import zlib from 'node:zlib';
const DIR = 'raw/mni', SETS = { allen: 'Allen_Human.nii.gz', massp: 'MASSP20.nii.gz', cerebellum: 'cerebellum.nii' }, FASTIGIAL = 'cerebellum-prob.nii';
const read = (f) => { const b = fs.readFileSync(`${DIR}/${f}`); return f.endsWith('.gz') ? zlib.gunzipSync(b) : b; };

/** The position of a NIfTI volume when it is stored as a rotation instead of a matrix. */
function quaternion(b) {
  const f = (o) => b.readFloatLE(o), [x, y, z] = [f(256), f(260), f(264)], w = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)), s = [f(80), f(84), f(88) * (f(76) < 0 ? -1 : 1)];
  const R = [[w * w + x * x - y * y - z * z, 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), w * w + y * y - x * x - z * z, 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), w * w + z * z - x * x - y * y]];
  return R.map((r, i) => [...r.map((v, j) => v * s[j]), f(268 + i * 4)]);
}

/** NIfTI-1 label volume: { dim, data, toMni([i,j,k]) } */
function readNifti(f) {
  const b = read(f), dim = [42, 44, 46].map((o) => b.readInt16LE(o)), type = b.readInt16LE(70), off = b.readFloatLE(108) || 352, n = dim[0] * dim[1] * dim[2];
  const get = { 2: (i) => b[off + i], 4: (i) => b.readInt16LE(off + i * 2), 8: (i) => b.readInt32LE(off + i * 4), 16: (i) => b.readFloatLE(off + i * 4), 256: (i) => b.readInt8(off + i) }[type]; if (!get || (b.readInt16LE(254) <= 0 && b.readInt16LE(252) <= 0)) throw new Error(`${f}: unsupported NIfTI file`);
  const data = new Uint8Array(n); for (let i = 0; i < n; i++) data[i] = get(i);
  const m = b.readInt16LE(254) > 0 ? [0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => b.readFloatLE(280 + r * 16 + c * 4))) : quaternion(b);
  return { dim, data, toMni: (p) => m.map((r) => r[0] * p[0] + r[1] * p[1] + r[2] * p[2] + r[3]) };
}

/** Smooth MNI (mm) -> body (cm) map: affine plus a 3D spline, left-right symmetric. Fitted on the shapes both spaces have. */
const W = JSON.parse(fs.readFileSync('content/mni-warp.json')); W.points = Float64Array.from(W.points); W.weights = Float64Array.from(W.weights);
export function toBody([mx, my, mz]) {
  const p = [-mx / 10, mz / 10, my / 10], o = [0, 1, 2].map((r) => W.affine[r][0] * p[0] + W.affine[r][1] * p[1] + W.affine[r][2] * p[2] + W.affine[r][3] + W.tail[0][r] * p[0] + W.tail[1][r] * p[1] + W.tail[2][r] * p[2] + W.tail[3][r]);
  for (let i = 0, q = W.points, w = W.weights; i < q.length; i += 3) { const x = p[0] - q[i], y = p[1] - q[i + 1], z = p[2] - q[i + 2], d = Math.sqrt(x * x + y * y + z * z); o[0] -= d * w[i]; o[1] -= d * w[i + 1]; o[2] -= d * w[i + 2]; }
  return o;
}

export function blur(v, [X, Y, Z], sigma) {
  if (!sigma) return v; const r = Math.ceil(sigma * 2.5), k = []; let s = 0; for (let i = -r; i <= r; i++) { k.push(Math.exp(-i * i / (2 * sigma * sigma))); s += k.at(-1); }
  for (const [n, st, a, sa, b, sb] of [[X, 1, Y, X, Z, X * Y], [Y, X, X, 1, Z, X * Y], [Z, X * Y, X, 1, Y, X]]) { const line = new Float32Array(n);
    for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const o = i * sa + j * sb; for (let t = 0; t < n; t++) { let q = 0; for (let u = -r; u <= r; u++) { const w = t + u; if (w >= 0 && w < n) q += v[o + w * st] * k[u + r]; } line[t] = q / s; } for (let t = 0; t < n; t++) v[o + t * st] = line[t]; } }
  return v;
}
/** Surface nets: one vertex per crossed cell, so the surface is closed and evenly meshed. Returns grid coordinates. */
export function surface(v, [X, Y, Z], iso) {
  const at = (x, y, z) => v[x + X * (y + Y * z)], id = new Map(), pos = [], idx = [], key = (x, y, z) => x + X * (y + Y * z);
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], O = C.map(([a, b, d]) => a + X * (b + Y * d));
  for (let z = 0; z < Z - 1; z++) for (let y = 0; y < Y - 1; y++) for (let x = 0; x < X - 1; x++) {
    const k0 = x + X * (y + Y * z); let m = 0; for (let q = 0; q < 8; q++) if (v[k0 + O[q]] >= iso) m |= 1 << q; if (!m || m === 255) continue; const c = O.map((o) => v[k0 + o] - iso);
    let n = 0; const s = [0, 0, 0]; for (const [a, b] of E) if ((c[a] >= 0) !== (c[b] >= 0)) { const t = c[a] / (c[a] - c[b]); for (let j = 0; j < 3; j++) s[j] += C[a][j] + t * (C[b][j] - C[a][j]); n++; }
    id.set(key(x, y, z), pos.length / 3); pos.push(x + s[0] / n, y + s[1] / n, z + s[2] / n);
  }
  const quad = (a, b, c, d, flip) => { const q = [a, b, c, d].map((k) => id.get(k)); if (flip) q.reverse(); idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
  for (let z = 1; z < Z - 1; z++) for (let y = 1; y < Y - 1; y++) for (let x = 1; x < X - 1; x++) { const s = at(x, y, z) >= iso;
    if (s !== (at(x + 1, y, z) >= iso)) quad(key(x, y - 1, z - 1), key(x, y, z - 1), key(x, y, z), key(x, y - 1, z), !s);
    if (s !== (at(x, y + 1, z) >= iso)) quad(key(x - 1, y, z - 1), key(x - 1, y, z), key(x, y, z), key(x, y, z - 1), !s);
    if (s !== (at(x, y, z + 1) >= iso)) quad(key(x - 1, y - 1, z), key(x, y - 1, z), key(x, y, z), key(x - 1, y, z), !s); }
  return { pos, idx };
}
/** Keep closed pieces with at least `share` of the biggest one's triangles; drops specks. */
function pieces({ pos, idx }, share) {
  const up = Array.from({ length: pos.length / 3 }, (_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < idx.length; i += 3) { up[find(idx[i])] = find(idx[i + 1]); up[find(idx[i + 1])] = find(idx[i + 2]); }
  const n = new Map(); for (let i = 0; i < idx.length; i += 3) { const r = find(idx[i]); n.set(r, (n.get(r) ?? 0) + 1); } const min = Math.max(...n.values()) * share;
  const map = new Map(), P = [], I = []; for (let i = 0; i < idx.length; i++) { if (n.get(find(idx[i])) < min) continue; let k = map.get(idx[i]); if (k === undefined) { k = P.length / 3; map.set(idx[i], k); P.push(...pos.slice(idx[i] * 3, idx[i] * 3 + 3)); } I.push(k); }
  return { pos: P, idx: I };
}
function finish(g, toMni, side, share) {
  const { pos, idx } = pieces(g, share), out = new Float32Array(pos.length); let sx = 0;
  for (let i = 0; i < pos.length; i += 3) { const q = toBody(toMni(pos.slice(i, i + 3))); out.set(q, i); sx += q[0]; }
  // outward triangles, whatever the mirrored axes did: a closed surface has positive volume
  let vol = 0; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((j) => idx[i + j] * 3), [px, py, pz] = [out[a], out[a + 1] - 160, out[a + 2]], [qx, qy, qz] = [out[b], out[b + 1] - 160, out[b + 2]], [rx, ry, rz] = [out[c], out[c + 1] - 160, out[c + 2]]; vol += px * (qy * rz - qz * ry) - py * (qx * rz - qz * rx) + pz * (qx * ry - qy * rx); }
  if (vol < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  if (side !== 'm' && (sx > 0 ? 'l' : 'r') !== side) throw new Error('side does not match position');
  return { side, geo: { pos: out, idx: new Uint32Array(idx) }, before: idx.length / 3 };
}

const vols = new Map();
/** The fastigial nuclei are too small and variable to win any voxel outright, so take half the peak of their probability maps. */
function fastigial() {
  const V = readNifti(FASTIGIAL), b = fs.readFileSync(`${DIR}/${FASTIGIAL}`), off = b.readFloatLE(108), n = V.data.length; V.data.fill(0);
  for (const k of [32, 33]) { let max = 0; for (let i = 0; i < n; i++) max = Math.max(max, b[off + k * n + i]); for (let i = 0; i < n; i++) if (b[off + k * n + i] > max / 2) V.data[i] = k; }
  return V;
}
/** The threshold at which the smoothed shape has as much volume as the voxels it came from, so thin shapes do not shrink away. */
const sameSize = (v, cells) => Math.max(0.12, v.filter((x) => x > 0.05).sort().at(-cells) ?? 0.12);
/** One structure from a label volume. spec: { set, labels | l+r, blur, split } */
export function fromLabels(spec) {
  const out = [];
  for (const side of spec.mid ? ['m'] : ['l', 'r']) {
    const key = spec.file ? spec.file.replace('*', side.toUpperCase()) : spec.set; if (!vols.has(key)) vols.set(key, key === 'fastigial' ? fastigial() : readNifti(SETS[key] ?? key)); // file: one structure per volume, * for L or R
    const V = vols.get(key), [X, Y, Z] = V.dim, [bottom, top] = spec.z ?? [-Infinity, Infinity];
    const want = new Set(spec.file ? [1] : spec.labels ?? spec[side]), ok = (i, x, y, z) => want.has(V.data[i]) && (!spec.z || (V.toMni([x, y, z])[2] >= bottom && V.toMni([x, y, z])[2] <= top)) && (side === 'm' || !(spec.labels || spec.file) || (V.toMni([x, y, z])[0] < 0) === (side === 'l'));
    const h = [X, Y, Z].map((q) => new Uint32Array(q)); let n = 0;
    for (let z = 0, i = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++, i++) if (ok(i, x, y, z)) { n++; h[0][x]++; h[1][y]++; h[2][z]++; }
    if (!n) throw new Error(`no voxels for ${JSON.stringify(spec)}`);
    const edge = (c, dir) => { let i = dir > 0 ? 0 : c.length - 1; for (let t = 0; (t += c[i]) < n * 0.004; ) i += dir; return i; }, lo = h.map((c) => Math.max(0, edge(c, 1) - 3)), hi = h.map((c) => Math.min(c.length - 1, edge(c, -1) + 3)); // skips stray voxels
    const up = spec.set === 'allen' ? 1 : 2, pad = 4, d = [0, 1, 2].map((j) => (hi[j] - lo[j] + 1 + 2 * pad) * up), v = new Float32Array(d[0] * d[1] * d[2]); // 1 mm labels are blurred on a 0.5 mm grid
    for (let z = 0, i = 0; z < d[2]; z++) for (let y = 0; y < d[1]; y++) for (let x = 0; x < d[0]; x++, i++) { const q = [x, y, z].map((c, j) => Math.floor(c / up) - pad + lo[j]); if (q.every((c, j) => c >= 0 && c < V.dim[j]) && ok(q[0] + X * (q[1] + Y * q[2]), ...q)) v[i] = 1; }
    blur(v, d, spec.blur ?? (up === 1 ? 0.9 : 1.3));
    const iso = spec.file ? sameSize(v, n * up ** 3) : spec.iso ?? (n * (up === 1 ? 1 : 8) < 500 ? 0.4 : 0.5); // blurring shrinks thin shapes a little
    out.push({ ...finish(surface(v, d, iso), (p) => V.toMni(p.map((c, j) => (c + 0.5) / up - 0.5 - pad + lo[j])), side, spec.share ?? 0.2), name: spec.file ?? `${spec.set} ${[...want].join('+')}` });
  }
  return out;
}

let paths;
/** DSI Studio .tt.gz: MATLAB v4 matrices; each path = size (u32), start (3 x i32, 1/32 voxel), then signed byte steps. */
function loadPaths() {
  if (paths) return paths; const b = read('HCP1065.tt.gz'), m = {}; let p = 0;
  while (p < b.length) { const [t, r, c, , l] = [0, 4, 8, 12, 16].map((o) => b.readInt32LE(p + o)); p += 20; const name = b.toString('latin1', p, p + l - 1); p += l; const n = r * c * [8, 4, 4, 2, 2, 1][Math.floor(t / 10) % 10]; m[name] = b.subarray(p, p + n); p += n; }
  const names = fs.readFileSync(`${DIR}/HCP1065.txt`, 'utf8').trim().split(/\r?\n/).map((s) => s.trim()), T = m.track, M = m.trans_to_mni, tr = Array.from({ length: 16 }, (_, i) => M.readFloatLE(i * 4)), by = new Map(names.map((n) => [n, []])); let k = 0;
  const bytes = m.cluster.length, count = (() => { let q = 0, n = 0; while (q < T.length) { q += T.readUInt32LE(q) + 13; n++; } return n; })(), cl = (i) => bytes === count * 2 ? m.cluster.readUInt16LE(i * 2) : bytes === count * 4 ? m.cluster.readUInt32LE(i * 4) : m.cluster[i];
  for (let q = 0; q < T.length; k++) { const n = T.readUInt32LE(q), c = [4, 8, 12].map((o) => T.readInt32LE(q + o)), out = []; const put = () => { const v = c.map((x) => x / 32); out.push([0, 1, 2].map((r) => tr[r * 4] * v[0] + tr[r * 4 + 1] * v[1] + tr[r * 4 + 2] * v[2] + tr[r * 4 + 3])); }; put();
    for (let o = q + 16; o + 2 < q + n + 13; o += 3) { c[0] += T.readInt8(o); c[1] += T.readInt8(o + 1); c[2] += T.readInt8(o + 2); put(); } by.get(names[cl(k)]).push(out); q += n + 13; }
  return (paths = by);
}
export const pathNames = () => [...loadPaths()].map(([n, l]) => [n, l.length]);
/** One tract: how densely its fiber paths fill space, as a surface. spec: { tract: [names with * for L/R] | mid } */
export function fromPaths(spec) {
  const all = loadPaths(), S = spec.voxel ?? 0.75, out = [];
  for (const side of spec.mid ? ['m'] : ['l', 'r']) {
    const list = spec.tract.flatMap((n) => { const q = all.get(n.replace('*', side.toUpperCase())); if (!q?.length) throw new Error(`no fiber paths: ${n}`); return q; }).map((l) => spec.maxZ === undefined ? l : l.filter((p) => p[2] <= spec.maxZ)).filter((l) => l.length > 1), flat = list.flat(), lo = [0, 1, 2].map((j) => flat.reduce((t, p) => Math.min(t, p[j]), 1e9) - 4), d = [0, 1, 2].map((j) => Math.ceil((flat.reduce((t, p) => Math.max(t, p[j]), -1e9) + 4 - lo[j]) / S)), v = new Float32Array(d[0] * d[1] * d[2]);
    for (const l of list) { const seen = new Set(); for (let i = 1; i < l.length; i++) { const n = Math.ceil(Math.hypot(...[0, 1, 2].map((j) => l[i][j] - l[i - 1][j])) / (S / 2)); for (let t = 0; t < n; t++) { const q = [0, 1, 2].map((j) => Math.round((l[i - 1][j] + (l[i][j] - l[i - 1][j]) * t / n - lo[j]) / S)); seen.add(q[0] + d[0] * (q[1] + d[1] * q[2])); } } for (const k of seen) v[k]++; }
    // One path is a hair; a voxel counts once enough paths run near it.
    blur(v, d, spec.blur ?? 1.1); const iso = spec.iso ?? 0.12;
    out.push({ ...finish(surface(v, d, iso), (p) => p.map((c, j) => c * S + lo[j]), side, spec.share ?? 0.05), name: spec.tract.join('+') });
  }
  return out;
}
