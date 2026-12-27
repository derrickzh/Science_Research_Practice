// npm run assets : raw FBX/GLB -> public/assets/*.glb + parts.json + reports. Repeatable.
import fs from 'node:fs';
import os from 'node:os';
import { Worker } from 'node:worker_threads';
import * as THREE from 'three';
import { Document, NodeIO, Logger, Verbosity } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { loadFbx } from './fbx.mjs';
import { shell } from './shell.mjs';
import { cordSegments } from './cord-segments.mjs';
import { loadCortex } from './cortex.mjs';
import { weld, weldWithNormals, simplify, cutAndCap, creaseNormals, mergeGeos } from './geometry.mjs';

// --sizes: quick budget check. Skips the camera search and writes to a scratch folder.
const SIZES_ONLY = process.argv.includes('--sizes');
const FBX = 'raw/NervousSystem100.fbx', VISCERAL = 'raw/VisceralSystem100.fbx', HRA = ['raw/VH_M_Spinal_Cord.glb'], MNI = 'raw/mni/Allen_Human.nii.gz', CORTEX = 'raw/cortex/pial_Destrieux_obj', BP = 'raw/bodyparts3d', OUT = SIZES_ONLY ? 'raw/sizes' : 'public/assets';
const LIMIT = { tris: 1_600_000, bytes: 1.5e6 };
const fail = (title, list) => { console.error(`\nASSET BUILD FAILED: ${title}\n  - ${list.join('\n  - ')}`); process.exit(1); };
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const clean = (s) => s.trim().replace(/\s+/g, ' ');
const base = (s) => clean(s).replace(/\.[rlg]$/, '');

// ---------- budgets: ratio of triangles kept, max error in cm, floor per mesh ----------
const BUDGET = {
  'deep-limbic': { ratio: 0.8, error: 0.01, floor: 800 }, 'ventricles-meninges': { ratio: 0.7, error: 0.015, floor: 800 },
  brainstem: { ratio: 0.7, error: 0.01, floor: 400 }, cerebellum: { ratio: 0.6, error: 0.015, floor: 900 },
  'spinal-cord': { ratio: 0.24, error: 0.01, floor: 500 }, 'cranial-nerves': { ratio: 0.32, error: 0.012, floor: 600 },
  'brachial-plexus': { ratio: 0.45, error: 0.012, floor: 300 }, 'lumbosacral-plexus': { ratio: 0.45, error: 0.015, floor: 300 },
  'cord-segments': { ratio: 0.4, error: 0.03, floor: 160 },
  atlas: { ratio: 0.3, error: 0.01, floor: 600 }, tract: { ratio: 0.085, error: 0.03, floor: 2500 },
};
const CORTEX_TRIS = 100_000, WHITE_TRIS = 2_500; // per hemisphere
const CREASE = { nerves: 85, cord: 60 };
const cap = (max, error) => ({ max, error });
const OVERRIDE = { 'Spinal lemniscus': cap(3600, 0.02), 'Lateral lemniscus': cap(1800, 0.02), 'Medial longitudinal fasciculus': cap(1800, 0.02), 'Posterior longitudinal fasciculus': cap(1800, 0.02), 'Central tegmental tract': cap(2200, 0.02), 'Hippocampal commissure': cap(1800, 0.01), 'Globus pallidus': cap(2700, 0.01), 'Optic tract': cap(1500, 0.01), 'Ganglia of sympathetic trunk': cap(4500, 0.015), 'Olfactory nerve (I)': cap(3900, 0.015), 'Superior cerebellar peduncle': cap(2400, 0.01), 'Falx cerebri': cap(4800, 0.015), 'Spinal dura': cap(13500, 0.025), 'Dorsal digital branches of radial nerve': cap(4500, 0.015), 'Inferior alveolar nerve': cap(3900, 0.015),
  'BP Internal capsule': { ratio: 0.03, error: 0.02, floor: 1600 }, 'BP Interventricular foramen': { ratio: 0.15, error: 0.01, floor: 300 }, 'White matter of spinal cord': { ratio: 0.45, error: 0.006, floor: 5000 }, 'Intercostal nerves': cap(12600, 0.025), 'Vagus nerve (X)': { ratio: 0.35, error: 0.01, floor: 6000 } };
// Cord meshes are open tubes. Cut them in the upper cervical cord and cap them, inner layers a hair higher.
const CUT_Y = 152;
const cutStep = (n) => /^White matter of spinal/.test(n) ? 0 : /horn of spinal|Lateral intermediate/.test(n) ? 0.012 : /proprius$|reticular process/.test(n) && !/^Nucleus/.test(n) ? 0.024 : /nucleus|^Nucleus|canal/i.test(n) ? 0.048 : 0.036;

// ---------- 1. parse ----------
for (const f of [FBX, VISCERAL, ...HRA, MNI, CORTEX, BP]) if (!fs.existsSync(f)) fail('missing raw file', [`${f} (see raw/README.md for the download link)`]);
const EXCLUDE = [
  [/^Cross Section /, 'cross-section helper'], [/^Medulla-path$/, 'path helper'], [/\.[jt]$/, 'label helper'],
  [/^White matter of telencephalon/, 'cerebral white matter, replaced by the matching surface of the full cortex model'],
  [/^Lateral ventricle/, 'replaced by the scanned ventricle, which comes in its five parts'],
  [/^Red nucleus/, 'replaced: a plain capsule about 6 mm from where two scan atlases put the red nucleus'],
  [/^Habenula/, 'replaced: a midline piece where the habenular commissure runs; the habenula is paired'],
  [/^Lentiform nucleus/, 'mislabelled: it has the shape of the internal capsule; the part uses putamen and globus pallidus'],
];
const { root, restored } = loadFbx(FBX);
// Z-Anatomy's cortex is an edited, mirrored copy of one hemisphere with pieces missing. scripts/cortex.mjs loads the original instead.
const OLD_CORTEX = new Set(JSON.parse(fs.readFileSync('content/replaced-meshes.json')).names);
const src = new Map(); // base name -> [{side, pos, path}]
const excluded = {};
const nodePath = new Map(); // base -> ancestor base names
let rawTris = 0, rawMeshes = 0;
const skip = (why) => { excluded[why] = (excluded[why] ?? 0) + 1; };
// Some objects hold several structures as loose pieces. b = the piece's box, t = the triangle's centre.
const SPLIT = {
  'Olfactory nerve (I)': (b, t) => b.max.z - b.min.z < 2 ? 'Olfactory nerve (I)' : t.z > 4.9 ? 'Olfactory bulb' : 'Olfactory tract', // strands = nerve; the solid piece widens into the bulb at z = 4.9 cm
  'Superior colliculus': (b) => Math.max(Math.abs(b.min.x), Math.abs(b.max.x)) > 1.2 ? 'Brachium of superior colliculus' : 'Superior colliculus',
  'Inferior colliculus': (b) => Math.max(Math.abs(b.min.x), Math.abs(b.max.x)) > 1.2 ? 'Brachium of inferior colliculus' : 'Inferior colliculus',
  Hypothalamus: (b) => b.max.y < 161.6 ? 'Tuber cinereum' : 'Hypothalamus',
};
const RELABEL = { 'Septal nuclei': 'Lamina terminalis' }; // same place and shape as the lamina terminalis, 0.2 mm from the BodyParts3D one; the septal nuclei lie above the anterior commissure
function split(pos, rule) {
  const { pos: wp } = weld(pos), at = new Map(), up = []; for (let i = 0; i < wp.length; i += 3) at.set([0, 1, 2].map((j) => Math.round(wp[i + j] * 1e3)).join(), i / 3), up.push(i / 3);
  const find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, n = pos.length / 9, v = []; for (let t = 0; t < n * 3; t++) v.push(at.get([0, 1, 2].map((j) => Math.round(pos[t * 3 + j] * 1e3)).join()));
  for (let t = 0; t < n; t++) { up[find(v[t * 3])] = find(v[t * 3 + 1]); up[find(v[t * 3 + 1])] = find(v[t * 3 + 2]); }
  const box = new Map(), P = new THREE.Vector3(), out = {}; v.forEach((i, k) => { const r = find(i); if (!box.has(r)) box.set(r, new THREE.Box3()); box.get(r).expandByPoint(P.fromArray(pos, k * 3)); });
  for (let t = 0; t < n; t++) { P.set(0, 0, 0); for (let k = 0; k < 9; k++) P.setComponent(k % 3, P.getComponent(k % 3) + pos[t * 9 + k] / 3); (out[rule(box.get(find(v[t * 3])), P)] ??= []).push(t); }
  return out;
}
root.traverse((o) => {
  if (!o.isMesh) return;
  const name = clean(o.userData.source), n = o.geometry.attributes.position.count;
  rawTris += n / 3; rawMeshes++;
  const anc = []; for (let p = o.parent; p && p !== root; p = p.parent) anc.unshift(clean(p.userData.source));
  if (anc.includes('Sense organs.g')) return skip('eye and ear (separate topic)');
  const ex = EXCLUDE.find(([re]) => re.test(name)); if (ex) return skip(ex[1]);
  if (OLD_CORTEX.has(base(name))) return skip('cortex, replaced by the full two-hemisphere surface');
  if (!n) return skip('empty mesh');
  const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
  const pos = g.attributes.position.clone().applyMatrix4(o.matrixWorld).array;
  const nor = g.attributes.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(o.matrixWorld)).array;
  if (o.matrixWorld.determinant() < 0) for (const a of [pos, nor]) for (let i = 0; i < a.length; i += 9) for (let j = 0; j < 3; j++) { const t = a[i + 3 + j]; a[i + 3 + j] = a[i + 6 + j]; a[i + 6 + j] = t; } // mirrored: fix winding
  let side = /\.r$/.test(name) ? 'r' : /\.l$/.test(name) ? 'l' : 'm';
  const b = base(name), put = (b, pos, nor) => { if (!src.has(b)) src.set(b, []); src.get(b).push({ side, pos: Float32Array.from(pos), nor: Float32Array.from(nor), name }); nodePath.set(b, anc.map((a) => base(a).replace(/\.$/, ''))); };
if (RELABEL[b]) return put(RELABEL[b], pos, nor);
  if (!SPLIT[b]) return put(b, pos, nor);
  const q = split(pos, SPLIT[b]); if (Object.keys(q).length < 2) fail('nothing to split', [name]);
  for (const [k, tri] of Object.entries(q)) put(k, tri.flatMap((t) => [...pos.subarray(t * 9, t * 9 + 9)]), tri.flatMap((t) => [...nor.subarray(t * 9, t * 9 + 9)]));
});
if (restored < 800) fail('could not read original names from the FBX', [`only ${restored} restored`]);
// Some right-hand meshes lost their suffix. Left is +x.
for (const [b, list] of src) if (list.length > 1 && list.some((m) => m.side === 'm')) for (const m of list) if (m.side === 'm') { let sx = 0; for (let i = 0; i < m.pos.length; i += 3) sx += m.pos[i]; m.side = sx > 0 ? 'l' : 'r'; if (list.filter((q) => q.side === m.side).length > 1) fail('side clash', [b]); }

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
let hraTris = 0;
for (const file of HRA) for (const node of (await io.read(file)).getRoot().listNodes()) {
  if (!node.getMesh()) continue;
  const m = new THREE.Matrix4().fromArray(node.getWorldMatrix()), arr = [], nrm = [], nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3();
  for (const p of node.getMesh().listPrimitives()) {
    const a = p.getAttribute('POSITION'), ix = p.getIndices()?.getArray() ?? Uint32Array.from({ length: a.getCount() }, (_, i) => i);
    for (const i of ix) { v.fromArray(a.getElement(i, [])).applyMatrix4(m).multiplyScalar(100); arr.push(v.x, v.y, v.z); v.fromArray(p.getAttribute('NORMAL').getElement(i, [])).applyNormalMatrix(nm); nrm.push(v.x, v.y, v.z); }
  }
  hraTris += arr.length / 9;
  const b = node.getName().replace(/_[LR]$/, ''); let sx = 0; for (let i = 0; i < arr.length; i += 3) sx += arr[i];
  if (!src.has(b)) src.set(b, []);
  // The file's own L/R tags are mirrored relative to its axes, so side comes from position (left is +x).
  src.get(b).push({ side: /_[LR]$/.test(node.getName()) ? null : 'm', sx: sx / (arr.length / 3), pos: new Float32Array(arr), nor: new Float32Array(nrm), name: node.getName(), hra: true });
}
for (const list of src.values()) if (list[0].hra && list.length === 2) { list.sort((a, b) => a.sx - b.sx); list[0].side = 'r'; list[1].side = 'l'; }

{ // The cord is cut at CUT_Y for its cross-section. Keep what the cut removes as plain scenery, so the cord still meets the medulla.
  const w = src.get('White matter of spinal cord')[0], pos = [], nor = [];
  for (let t = 0; t < w.pos.length; t += 9) if (Math.max(w.pos[t + 1], w.pos[t + 4], w.pos[t + 7]) > CUT_Y) for (let k = 0; k < 9; k += 3) { const y = w.pos[t + k + 1]; pos.push(w.pos[t + k], Math.max(y, CUT_Y - 0.02), w.pos[t + k + 2]); nor.push(w.nor[t + k], w.nor[t + k + 1], w.nor[t + k + 2]); }
  src.set('Upper cervical cord', [{ side: 'm', pos: new Float32Array(pos), nor: new Float32Array(nor), name: 'White matter of spinal cord' }]); nodePath.set('Upper cervical cord', nodePath.get('White matter of spinal cord'));
}
for (const c of cordSegments(src, 153.9)) { src.set(c.name, [{ side: 'm', pos: c.pos, nor: c.nor, name: `White matter of spinal cord, ${c.name.slice(13)}` }]); nodePath.set(c.name, ['Central nervous system', 'Spinal cord']); }
// The pituitary and pineal gland are filed under the viscera, in the same body space.
loadFbx(VISCERAL).root.traverse((o) => {
  const name = clean(o.userData.source ?? ''); if (!o.isMesh || !['Pineal gland', 'Adenohypophysis', 'Neurohypophysis'].includes(name)) return;
  const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry).clone().applyMatrix4(o.matrixWorld);
  src.set(name, [{ side: 'm', pos: g.attributes.position.array, nor: g.attributes.normal.array, name }]);
});
// BodyParts3D fills a few deep gaps. It is another body, so a fitted transform places it (see DECISIONS.md).
const FIT = JSON.parse(fs.readFileSync('content/bodyparts-fit.json')).matrix;
const readStl = (f) => { const b = fs.readFileSync(f), t = b.subarray(0, 400).toString('latin1'); if (t.startsWith('solid') && t.includes('facet')) return Float32Array.from([...b.toString('latin1').matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)].flatMap((m) => [+m[1], +m[2], +m[3]])); const n = b.readUInt32LE(80), o = new Float32Array(n * 9); for (let i = 0; i < n; i++) for (let j = 0; j < 9; j++) o[i * 9 + j] = b.readFloatLE(84 + i * 50 + 12 + j * 4); return o; };
for (const [name, ids] of [['Internal capsule', ['FMA72908', 'FMA72909']], ['Interventricular foramen', ['FMA75351']]]) {
  const list = ids.map((id) => { const p = readStl(`${BP}/${id}.stl`), pos = new Float32Array(p.length); let sx = 0;
    for (let i = 0; i < p.length; i += 3) { for (let j = 0; j < 3; j++) pos[i + j] = p[i] * FIT[0][j] + p[i + 1] * FIT[1][j] + p[i + 2] * FIT[2][j] + FIT[3][j]; sx += pos[i]; }
    return { side: ids.length === 1 ? 'm' : sx > 0 ? 'l' : 'r', pos, name: id, smooth: true }; }); // side from position: some of the source's own tags are swapped
  if (list.length === 2 && list[0].side === list[1].side) fail('side clash', [name]); src.set(`BP ${name}`, list);
}
// Scan-based atlases, warped into this brain. content/atlas-parts.json says which labels or fiber paths make each piece.
{ const list = Object.entries(JSON.parse(fs.readFileSync('content/atlas-parts.json'))), n = Math.min(4, os.availableParallelism()), share = Array.from({ length: n }, () => []); list.sort((a, b) => !!b[1].tract - !!a[1].tract).forEach((e, i) => share[i % n].push(e));
  const done = (await Promise.all(share.map((d) => new Promise((ok, no) => { const w = new Worker(new URL('./atlas-worker.mjs', import.meta.url), { workerData: d }); w.once('message', ok); w.once('error', no); })))).flat().sort((a, b) => (a[0] < b[0] ? -1 : 1));
  for (const [name, meshes] of done) { if (src.has(name)) fail('atlas piece would replace a mesh', [name]); src.set(name, meshes.map((m) => ({ ...m, raw: m.geo, geo: undefined }))); } }
// Cortex: already simplified as one surface per hemisphere, then split by region.
const LOBE = Object.entries(JSON.parse(fs.readFileSync('content/cortex-regions.json'))).filter(([, l]) => Array.isArray(l)).flatMap(([lobe, l]) => l.map((x) => [x, lobe]));
for (const { region, side, geo, before } of loadCortex({ tris: CORTEX_TRIS, whiteTris: WHITE_TRIS })) { if (!src.has(region)) src.set(region, []); src.get(region).push({ side, geo, before, name: region }); nodePath.set(region, ['Central nervous system', 'Brain', 'Cerebrum', 'Telencephalon']); }
for (const [x, lobe] of LOBE) { if (!src.has(x)) fail('cortex region missing', [x]); nodePath.get(x).push(lobe); }

// ---------- 2. resolve parts ----------
const units = fs.readdirSync('content/units').filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(`content/units/${f}`))).sort((a, b) => a.order - b.order);
const errors = [];
const names = [...src.keys()];
const resolve = (u, p) => {
  const set = new Set(p.src ?? []);
  for (const s of set) if (!src.has(s)) errors.push(`${u.id} / ${p.name}: no mesh called "${s}"`);
  for (const g of p.group ?? []) { const hit = names.filter((n) => nodePath.get(n)?.includes(g)); if (!hit.length) errors.push(`${u.id} / ${p.name}: empty group "${g}"`); hit.forEach((h) => set.add(h)); }
  for (const g of p.subtree ?? []) { if (!src.has(g)) errors.push(`${u.id} / ${p.name}: no mesh "${g}"`); set.add(g); names.filter((n) => nodePath.get(n)?.includes(g)).forEach((h) => set.add(h)); }
  (p.except ?? []).forEach((e) => set.delete(e));
  if (!set.size) errors.push(`${u.id} / ${p.name}: part has no mesh`);
  return [...set];
};
// Every name shown must be a standard term: Terminologia Anatomica 2 (numbers), or the 1998 edition (A-codes) where TA2 has none.
const TERMS = JSON.parse(fs.readFileSync('content/terms.json')), norm = (s) => s.toLowerCase().replace(/grey/g, 'gray').replace(/fibre/g, 'fiber').replace(/\s*\[[^\]]*\]|\s*\([ivx]+\)$/g, '').replace(/[()]/g, '').trim();
function checkTerm(u, p) {
  const codes = [p.ta].flat(); if (!p.ta || codes.some((c) => !TERMS[c])) return errors.push(`${u.id} / ${p.name}: no valid standard term code (${p.ta})`);
  if (!p.taName && !codes.some((c) => TERMS[c].en.split(' ; ').some((t) => norm(t) === norm(p.name)))) errors.push(`${u.id} / ${p.name}: shown name is not the standard term "${codes.map((c) => TERMS[c].en)}"`);
}
const home = new Map(), ids = new Set();
for (const u of units) for (const p of u.parts) {
  p.sources = resolve(u, p); p.id = p.id ?? slug(p.name);
  if (ids.has(p.id)) errors.push(`duplicate part id ${p.id}`); ids.add(p.id);
  checkTerm(u, p);
  if (![1, 2, 3].includes(p.level)) errors.push(`${p.id}: bad level`);
}
// A mesh lives in the unit where a part names it directly (most specific part wins); groups never claim.
for (const u of units) {
  for (const p of u.parts) if (!p.group && !p.subtree) for (const s of p.sources) if (!home.has(s)) home.set(s, u.id);
  for (const s of u.scenery ?? []) { if (!src.has(s.src)) errors.push(`${u.id}: scenery "${s.src}" missing`); if (!home.has(s.src)) home.set(s.src, u.id); }
}
for (const u of units) for (const p of u.parts) for (const s of p.sources) if (!home.has(s)) home.set(s, u.id);
const orphans = names.filter((n) => !home.has(n) && !src.get(n)[0].hra);
if (orphans.length) errors.push(...orphans.map((o) => `mesh with no part: "${o}" (add a part, scenery or an exclusion)`));
if (errors.length) fail('parts and meshes do not match', errors);

// ---------- 3. weld, cut, simplify ----------
const meshes = new Map(); // id -> {id, base, side, unit, geo}
const bySource = new Map();
const smoothNormals = (g) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(g.pos, 3)); b.setIndex(new THREE.BufferAttribute(g.idx, 1)); b.computeVertexNormals(); return { ...g, nor: b.attributes.normal.array }; };
const isTract = (b, uid) => b !== 'Upper cervical cord' && (uid === 'spinal-cord' || b === 'Central canal') && !/root of spinal|ganglion|Ganglia|Sympath|Intercostal|Cauda/.test(b);
for (const [b, uid] of home) for (const m of src.get(b)) {
  const id = slug(b) + (m.side === 'm' ? '' : `.${m.side}`) + (b.endsWith("'") ? '-upper' : '');
  if (meshes.has(id)) fail('mesh id clash', [id]);
  if (m.geo) { meshes.set(id, { id, base: b, side: m.side, unit: uid, layer: units.find((u) => u.id === uid).layer, geo: m.geo, before: m.before }); if (!bySource.has(b)) bySource.set(b, []); bySource.get(b).push(id); continue; }
  const tract = isTract(b, uid), bud = OVERRIDE[b] ?? (m.raw ? BUDGET[m.tract ? 'tract' : 'atlas'] : BUDGET[uid]);
  let g = m.raw ? smoothNormals(m.raw) : tract ? weld(m.pos) : m.smooth ? smoothNormals(weld(m.pos, 2e-3)) : weldWithNormals(m.pos, m.nor, m.hra ? 2e-3 : 1e-3); const before = m.before ?? m.pos.length / 9;
  if (tract) { // cut first, then simplify with the rim locked, so the cross-section stays crisp
    const c = cutAndCap(g, CUT_Y + cutStep(b)); g = c.geo;
    if (!c.caps || c.open) fail('cord cut did not close', [`${b}: loops ${c.loops}, open ${c.open}, caps ${c.caps}`]);
  }
  g = simplify(g, bud.max ? { ratio: 0, error: bud.error, floor: bud.max } : bud, tract);
  meshes.set(id, { id, base: b, side: m.side, unit: uid, layer: units.find((u) => u.id === uid).layer, geo: g, before });
  if (!bySource.has(b)) bySource.set(b, []); bySource.get(b).push(id);
}

// ---------- 4. camera angles ----------
const unitById = new Map(units.map((u) => [u.id, u]));
const inUnits = (list) => [...meshes.values()].filter((m) => list.includes(m.unit));
const MIN_RADIUS = { cortex: 2.6, deep: 1.5, meninges: 1.5, brainstem: 0.8 }; // keep some surroundings in frame, cm
const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const half = (u) => ['cortex', 'deep', 'meninges', 'brainstem'].includes(u.layer); // aim at the left half; the right is hidden in medial views
const viewJobs = [], parts = [], V0 = new THREE.Vector3();
const rimBox = new THREE.Box3();
for (const id of bySource.get('White matter of spinal cord')) { const { pos } = meshes.get(id).geo; for (let i = 0; i < pos.length; i += 3) if (pos[i + 1] > CUT_Y - 0.01) rimBox.expandByPoint(V0.fromArray(pos, i)); }
const CORD = { center: rimBox.getCenter(new THREE.Vector3()), size: rimBox.getSize(new THREE.Vector3()) };
for (const u of units) {
  // Everything drawn solid with this unit, plus any mesh its parts borrow from elsewhere.
  const need = new Set(u.parts.flatMap((p) => p.sources.map((s) => home.get(s))));
  u.files = [u.id, ...[...new Set([...need, ...(u.context ?? [])])].filter((x) => x !== u.id)];
  const hidden = new Set(u.parts.filter((p) => (u.hiddenByDefault ?? []).includes(p.name)).flatMap((p) => p.sources.flatMap((s) => bySource.get(s))));
  const borrowed = new Set(u.parts.flatMap((p) => p.sources.flatMap((s) => bySource.get(s))));
  u.solid = [...meshes.values()].filter((m) => m.unit === u.id || (u.context ?? []).includes(m.unit) || borrowed.has(m.id)).filter((m) => !hidden.has(m.id));
  const jobs = [];
  for (const p of u.parts) {
    const mids = p.sources.flatMap((s) => bySource.get(s)), all = mids.map((i) => meshes.get(i));
    const paired = all.some((m) => m.side !== 'm');
    const lefts = all.filter((m) => m.side !== 'r'); // aim at the left copy, like a standard lateral view
    const box = new THREE.Box3(); lefts.forEach((m) => { for (let i = 0; i < m.geo.pos.length; i += 3) box.expandByPoint(V0.fromArray(m.geo.pos, i)); });
    if (p.focus) { box.min.y = Math.max(box.min.y, p.focus[0]); box.max.y = Math.min(box.max.y, p.focus[1]); box.min.x = Math.max(box.min.x, 0); }
    const sph = box.getBoundingSphere(new THREE.Sphere());
    let view;
    if (u.view === 'cross-section' && p.view !== 'side') {
      // Looking down and slightly from the front puts posterior at the top, as in textbooks. Tiny tracts get a closer view.
      const rim = new THREE.Box3(); all.forEach((m) => { for (let i = 0; i < m.geo.pos.length; i += 3) if (m.geo.pos[i + 1] > CUT_Y - 0.01 && m.geo.pos[i] > 0) rim.expandByPoint(V0.fromArray(m.geo.pos, i)); });
      const rs = rim.getBoundingSphere(new THREE.Sphere()), radius = THREE.MathUtils.clamp(rs.radius * 4.5, 0.22, 0.62);
      const c = CORD.center.clone().lerp(rs.center, ((0.62 - radius) / 0.4) * 0.8);
      view = { dir: V(0.05, 0.96, 0.28).toArray().map((v) => +v.toFixed(3)), target: [c.x, CUT_Y - 0.05, c.z].map((v) => +v.toFixed(3)), radius: +radius.toFixed(2), ...cutView(p, u) };
    } else {
      const prefer = u.layer === 'nerves' && u.id !== 'cranial-nerves' ? [V(0, 0, 1), V(0, 0, -1)] : u.id === 'cranial-nerves' ? [V(0, 0, 1), V(1, 0, 1), V(1, 0, 0)] : [V(1, 0, 0), V(1, 0, 1), V(-1, 0, 0), V(1, 1, 1)];
      jobs.push({ id: p.id, targets: lefts.map((m) => m.id), prefer: prefer.map((v) => v.toArray()), dirs: p.cam ? [p.cam] : null, noCore: !!p.noCore });
      view = { target: sph.center.toArray().map((v) => +v.toFixed(2)), radius: +Math.max(sph.radius * (sph.radius < 1.5 ? 1.3 : sph.radius > 4 ? 0.75 : 1), MIN_RADIUS[u.layer] ?? 0.9).toFixed(2) };
    }
    const path = (p.path ? p.path : nodePath.get(p.sources[0]))?.map((n) => n.replace(/\bfibre/g, 'fiber').replace(/\bgrey\b/g, 'gray').replace(/\bGrey\b/g, 'Gray')); // US spelling, like the names
    if (!path?.length) fail('part has no place in the tree', [p.name]);
    parts.push({ id: p.id, name: p.name, synonyms: p.syn ?? [], terms: [p.ta].flat().map((c) => ({ code: c, list: c[0] === 'A' ? 'TA98' : 'TA2', latin: TERMS[c].la })), level: p.level, unit: u.id, side: paired ? 'paired' : 'midline', parentPath: path, sources: p.sources, meshes: mids, camera: view, ...(u.layer === 'nerves' || p.view === 'side' || p.thin ? { thin: true } : {}), ...(p.note ? { note: p.note } : {}) });
  }
  if (!SIZES_ONLY && jobs.length) viewJobs.push({ core: (u.core ?? []).flatMap((b) => bySource.get(b)), meshes: [...new Map([...u.solid, ...jobs.flatMap((j) => j.targets.map((i) => meshes.get(i)))].map((m) => [m.id, { id: m.id, geo: m.geo }])).values()], solid: u.solid.filter((m) => !half(u) || m.side !== 'r').map((m) => m.id), right: half(u) ? u.solid.filter((m) => m.side === 'r').map((m) => m.id) : [], jobs });
}
{ // camera search is the slow step: share it between CPU cores, biggest units first
  const byId = new Map(parts.map((p) => [p.id, p])); viewJobs.sort((a, b) => b.jobs.length - a.jobs.length);
  const work = async () => { for (let j; (j = viewJobs.shift());) {
    const found = await new Promise((ok, no) => { const w = new Worker(new URL('./views.mjs', import.meta.url), { workerData: j }); w.once('message', ok); w.once('error', no); });
    for (const { id, view } of found) {
      const hide = [...(view.dir[0] < -0.2 ? j.right : []), ...(j.jobs.find((q) => q.id === id).noCore ? j.core : [])];
      const twin = (x) => x.replace(/\.([lr])$/, (_, q) => q === 'l' ? '.r' : '.l'), mine = new Set(byId.get(id).meshes);
      view.fade = [...new Set([...view.fade, ...view.fade.map(twin).filter((x) => meshes.has(x) && !mine.has(x))])];
      Object.assign(byId.get(id).camera, view, hide.length ? { hide: [...new Set(hide)] } : {});
    }
  } };
  await Promise.all(Array.from({ length: Math.min(4, os.availableParallelism()) }, work));
}
function cutView(p, u) {
  // On the cut face only the enclosing layers can cover a part: the steps in cutStep keep inner layers on top.
  const h = Math.max(...p.sources.map(cutStep));
  return { clear: 1, clearAfterFade: 1, hide: u.solid.filter((m) => !isTract(m.base, u.id)).map((m) => m.id), fade: [], cutHeight: +(CUT_Y + h).toFixed(3) };
}

// ---------- 5. write ----------
if (!SIZES_ONLY) fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
async function writeGlb(file, list) {
  const doc = new Document().setLogger(new Logger(Verbosity.WARN)), buf = doc.createBuffer(), scene = doc.createScene(); let tris = 0;
  const mat = doc.createMaterial('shared');
  for (const m of list) {
    const g = m.geo.nor ? m.geo : creaseNormals(m.geo, m.crease ?? CREASE[m.layer] ?? 55); tris += g.idx.length / 3;
    const acc = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
    const prim = doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', g.pos.length / 3 > 65535 ? g.idx : new Uint16Array(g.idx))).setAttribute('POSITION', acc('VEC3', g.pos)).setAttribute('NORMAL', acc('VEC3', g.nor));
    scene.addChild(doc.createNode(m.id).setExtras({ src: m.id }).setMesh(doc.createMesh(m.id).addPrimitive(prim)));
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8 }));
  await io.write(`${OUT}/${file}`, doc);
  return { file, meshes: list.length, tris, bytes: fs.statSync(`${OUT}/${file}`).size };
}
const report = [];
for (const u of units) { const list = inUnits([u.id]); report.push({ title: u.title, parts: u.parts.length, before: Math.round(list.reduce((t, m) => t + m.before, 0)), ...(await writeGlb(`${u.id}.glb`, list)) }); }

// Overview: merged by region, outer cortex only.
const OV = [
  ['cortex.l', ['lobes-gyri', 'sulci'], 'l', 4600, 0.25], ['cortex.r', ['lobes-gyri', 'sulci'], 'r', 4600, 0.25], ['cerebellum', ['cerebellum'], null, 2200, 0.25],
  ['brainstem', null, null, 900, 0.2, ['Midbrain', 'Pons', 'Medulla oblongata']], ['spinal-cord', null, null, 700, 0.1, ['White matter of spinal cord', 'Upper cervical cord', 'Cauda equina']],
  ['cranial-nerves', ['cranial-nerves'], null, 6000, 0.05], ['upper-limb', ['brachial-plexus'], null, 7500, 0.05], ['lower-limb', ['lumbosacral-plexus'], null, 7000, 0.06], ['trunk', null, null, 5500, 0.06, ['Intercostal nerves', 'Sympathetic trunk', 'Anterior root of spinal nerve']],
];
const ov = OV.map(([id, us, side, target, error, list]) => {
  const pick = [...meshes.values()].filter((m) => (list ? list.includes(m.base) : us.includes(m.unit)) && (!side || m.side === side) && (id !== 'cranial-nerves' || m.base !== 'Meningeal branch of maxillary nerve'));
  let g;
  if (id.startsWith('cortex')) {
    const m = mergeGeos(pick.map((q) => q.geo)), pos = [], nor = []; for (const i of m.idx) for (let k = 0; k < 3; k++) { pos.push(m.pos[i * 3 + k]); nor.push(m.nor[i * 3 + k]); }
    g = weldWithNormals(pos, nor); // keeps the smooth shading of the full surface
  } else g = mergeGeos(pick.map((m) => m.geo));
  return { id, geo: simplify(g, { ratio: target / (g.idx.length / 3), error, floor: 300 }), crease: 80 };
});
report.push({ title: 'Faint brain outline', parts: 2, before: 0, ...(await writeGlb('shell.glb', ['l', 'r'].map((side) => ({ id: `shell.${side}`, geo: smoothNormals(simplify(shell([...meshes.values()].filter((m) => m.side === side && ['lobes-gyri', 'sulci'].includes(m.unit)).map((m) => m.geo.pos)), { ratio: 0.5, error: 0.03, floor: 6000 })) })))) });
report.push({ title: 'Whole body overview', parts: ov.length, before: Math.round(rawTris), ...(await writeGlb('overview.glb', ov)) });

// ---------- 6. validate and report ----------
const problems = [];
const quizMeshes = new Set(parts.flatMap((p) => p.meshes));
const scenery = new Map(units.flatMap((u) => (u.scenery ?? []).flatMap((s) => bySource.get(s.src).map((i) => [i, s.why]))));
for (const id of meshes.keys()) if (!quizMeshes.has(id) && !scenery.has(id)) problems.push(`mesh ${id} belongs to no part`);
for (const u of units) { // re-read the written files, so this checks what the app will load
  const doc = await io.read(`${OUT}/${u.id}.glb`); const got = new Set(doc.getRoot().listNodes().map((n) => n.getExtras().src).filter(Boolean));
  for (const m of inUnits([u.id])) if (!got.has(m.id)) problems.push(`${u.id}.glb lost ${m.id}`);
}
for (const p of parts) if (!p.meshes.length) problems.push(`${p.id} has no mesh`);
const seen = new Map();
for (const p of parts) for (const n of new Set([p.name, ...p.synonyms].map((s) => slug(s)))) { const k = `${p.unit}|${n}`; if (seen.has(k) && seen.get(k) !== p.id) problems.push(`"${n}" names both ${seen.get(k)} and ${p.id} in ${p.unit}`); seen.set(k, p.id); }
const setKey = new Map(); for (const p of parts) { const k = p.meshes.slice().sort().join(); if (setKey.has(k)) problems.push(`${p.id} and ${setKey.get(k)} use exactly the same meshes`); setKey.set(k, p.id); }
const total = report.reduce((t, r) => t + r.tris, 0);
if (total > LIMIT.tris) problems.push(`total ${total} triangles is over ${LIMIT.tris}`);
for (const r of report) if (r.bytes > LIMIT.bytes) problems.push(`${r.file} is ${(r.bytes / 1e6).toFixed(2)} MB, over the limit`);
if (process.argv.includes('--sizes') || problems.length) console.log(report.map((r) => `${r.file.padEnd(26)}${String(r.before).padStart(9)} -> ${String(r.tris).padStart(7)} ${Math.round(r.bytes / 1000)} KB`).join('\n'), '\ntotal', total);
if (problems.length) fail('validation', problems);

if (SIZES_ONLY) process.exit(0);
const layers = Object.fromEntries([...meshes.values()].map((m) => [m.id, { unit: m.unit, side: m.side, source: m.base, layer: unitById.get(m.unit).layer }]));
fs.writeFileSync(`${OUT}/parts.json`, JSON.stringify({
  units: units.map((u) => ({ id: u.id, order: u.order, title: u.title, model: u.model, layer: u.layer, files: u.files, ghost: u.ghost ?? [], view: u.view ?? null, solid: u.solid.map((m) => m.id) })),
  scenery: Object.fromEntries(scenery), meshes: layers, parts,
}));
const md = ['| File | Unit | Parts | Meshes | Triangles in source | Triangles kept | Size |', '|---|---|--:|--:|--:|--:|--:|', ...report.map((r) => `| ${r.file} | ${r.title} | ${r.parts} | ${r.meshes} | ${r.before.toLocaleString('en-US')} | ${r.tris.toLocaleString('en-US')} | ${Math.round(r.bytes / 1000)} KB |`), `| **Total** | | **${parts.length}** | | | **${total.toLocaleString('en-US')}** | **${(report.reduce((t, r) => t + r.bytes, 0) / 1e6).toFixed(2)} MB** |`].join('\n');
fs.writeFileSync('docs/asset-sizes.md', `# Asset sizes\n\nWritten by \`npm run assets\`. Do not edit.\n\n${md}\n`);
console.log(md);
console.log(`\nSource: ${rawMeshes} FBX mesh objects, ${Math.round(rawTris).toLocaleString('en-US')} triangles; HRA ${Math.round(hraTris).toLocaleString('en-US')} triangles. Skipped:`, excluded);
const buried = parts.filter((p) => p.camera.clearAfterFade < 0.7); console.log(`Parts under 70% clear even after fading: ${buried.map((p) => `${p.id} ${p.camera.clearAfterFade}`).join(', ') || 'none'}`);
console.log(`Parts that need something faded: ${parts.filter((p) => p.camera.fade.length).length} of ${parts.length}`);
