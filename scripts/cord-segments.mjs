// Cuts the main body's own spinal cord into C1 to S5. How long each segment is comes from the Human Reference Atlas cord, a real one.
// (The nerve roots of the main body leave the cord level with their vertebrae, which is a simplification, so they can't set the levels.)
import * as THREE from 'three';
const NUM = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const rank = (n) => { const c = n.match(/_C(\d)_/); if (c) return +c[1]; const m = n.match(/VH_M_(\w+?)_(thoracic|lumbar|sacral)_/); return m ? { thoracic: 8, lumbar: 20, sacral: 25 }[m[2]] + NUM.indexOf(m[1]) + 1 : 0; };
export function cordSegments(src, top) {
  const names = [...src.keys()].filter((n) => /^VH_M_/.test(n) && rank(n)).sort((a, b) => rank(a) - rank(b)); if (names.length !== 30) throw new Error(`expected 30 cord segments, found ${names.length}`);
  const verts = names.map((n) => { const { pos } = src.get(n)[0], m = new Map(); for (let i = 0; i < pos.length; i += 3) m.set([pos[i], pos[i + 1], pos[i + 2]].map((v) => Math.round(v * 500)).join(), new THREE.Vector3().fromArray(pos, i)); return m; });
  const mean = (l) => l.reduce((t, v) => t.add(v), new THREE.Vector3()).divideScalar(l.length), mid = verts.map((m) => mean([...m.values()].map((v) => v.clone())));
  const planes = names.slice(1).map((_, i) => { // border i sits at the mean of the points where the neighbours meet (within 0.5 mm)
    const A = [...verts[i].values()], B = [...verts[i + 1].values()], near = (P, Q) => P.filter((p) => Q.some((q) => p.distanceToSquared(q) < 0.05 ** 2)), both = [...near(A, B), ...near(B, A)];
    if (both.length < 6) throw new Error(`segments ${i + 1} and ${i + 2} do not touch`);
    return { coplanar: mean(both.map((v) => v.clone())) }; });
  // How far along a real cord each border sits, from the top of C1 to the tip.
  const spine = [mid[0].clone().multiplyScalar(2).sub(planes[0].coplanar), ...planes.map((p) => p.coplanar)], tip = [...verts[29].values()].reduce((a, b) => (a.y < b.y ? a : b)); spine.push(tip);
  const run = [0]; for (let i = 1; i < spine.length; i++) run.push(run[i - 1] + spine[i].distanceTo(spine[i - 1])); const frac = run.map((r) => r / run[30]);
  // The same fractions along the main body's cord, measured on its centre line.
  const cord = src.get('White matter of spinal cord')[0], P = cord.pos, rows = new Map(); for (let i = 0; i < P.length; i += 3) { if (P[i + 1] > top) continue; const k = Math.round(P[i + 1] * 2); if (!rows.has(k)) rows.set(k, new THREE.Box3()); rows.get(k).expandByPoint(new THREE.Vector3().fromArray(P, i)); }
  const line = [...rows].sort((a, b) => b[0] - a[0]).map(([k, b]) => new THREE.Vector3(0, k / 2, (b.min.z + b.max.z) / 2)), sm = line.map((_, i) => { const q = line.slice(Math.max(0, i - 3), i + 4); return mean(q.map((v) => v.clone())); }); sm[0].y = top; sm.at(-1).y = Math.min(...[...rows.values()].map((b) => b.min.y));
  const len = [0]; for (let i = 1; i < sm.length; i++) len.push(len[i - 1] + sm[i].distanceTo(sm[i - 1]));
  const cuts = frac.map((f) => { const d = f * len.at(-1); let i = 1; while (i < len.length - 1 && len[i] < d) i++; const t = (d - len[i - 1]) / (len[i] - len[i - 1]); return new THREE.Plane().setFromNormalAndCoplanarPoint(sm[Math.min(sm.length - 1, i + 1)].clone().sub(sm[Math.max(0, i - 2)]).normalize(), sm[i - 1].clone().lerp(sm[i], t)); });
  const out = names.map(() => ({ pos: [], nor: [] }));
  const emit = (poly, i) => { for (let k = 2; k < poly.length; k++) for (const v of [poly[0], poly[k - 1], poly[k]]) { out[i].pos.push(...v.p); out[i].nor.push(...v.n); } };
  const cut = (poly, pl, keep) => { const r = []; poly.forEach((a, k) => { const b = poly[(k + 1) % poly.length], da = pl.distanceToPoint(a.p) * keep, db = pl.distanceToPoint(b.p) * keep; if (da >= 0) r.push(a); if (da * db < 0) { const t = da / (da - db); r.push({ p: a.p.clone().lerp(b.p, t), n: a.n.clone().lerp(b.n, t).normalize() }); } }); return r; };
  for (let t = 0; t < P.length; t += 9) { const tri = [0, 3, 6].map((o) => ({ p: new THREE.Vector3().fromArray(P, t + o), n: new THREE.Vector3().fromArray(cord.nor, t + o) }));
    for (let s = 0; s < 30; s++) { const d = tri.map((v) => [cuts[s].distanceToPoint(v.p), cuts[s + 1].distanceToPoint(v.p)]); if (d.every((q) => q[0] < 0) || (s < 29 && d.every((q) => q[1] > 0))) continue;
      let poly = cut(tri, cuts[s], 1); if (s < 29 && poly.length) poly = cut(poly, cuts[s + 1], -1); if (poly.length > 2) emit(poly, s); } }
  names.forEach((n) => src.delete(n));
  return out.map((o, i) => ({ name: LABEL(i), pos: new Float32Array(o.pos), nor: new Float32Array(o.nor), from: +(-cuts[i].constant / cuts[i].normal.y).toFixed(1), share: +(frac[i + 1] - frac[i]).toFixed(3) }));
}
const LABEL = (i) => `Cord segment ${i < 8 ? `C${i + 1}` : i < 20 ? `T${i - 7}` : i < 25 ? `L${i - 19}` : `S${i - 24}`}`;
