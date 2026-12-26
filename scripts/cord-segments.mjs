// The segments in the source meet along ragged, stepped edges. Same surface, same levels, but cut with a flat plane at each border.
import * as THREE from 'three';
const NUM = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const rank = (n) => { const c = n.match(/_C(\d)_/); if (c) return +c[1]; const m = n.match(/VH_M_(\w+?)_(thoracic|lumbar|sacral)_/); return m ? { thoracic: 8, lumbar: 20, sacral: 25 }[m[2]] + NUM.indexOf(m[1]) + 1 : 0; };
export function recutSegments(src) {
  const names = [...src.keys()].filter((n) => /^VH_M_/.test(n) && rank(n)).sort((a, b) => rank(a) - rank(b)); if (names.length !== 30) throw new Error(`expected 30 cord segments, found ${names.length}`);
  const verts = names.map((n) => { const { pos } = src.get(n)[0], m = new Map(); for (let i = 0; i < pos.length; i += 3) m.set([pos[i], pos[i + 1], pos[i + 2]].map((v) => Math.round(v * 500)).join(), new THREE.Vector3().fromArray(pos, i)); return m; });
  const mean = (l) => l.reduce((t, v) => t.add(v), new THREE.Vector3()).divideScalar(l.length), mid = verts.map((m) => mean([...m.values()]));
  const planes = names.slice(1).map((_, i) => { // border i sits at the mean of the points where the neighbours meet (within 0.5 mm)
    const A = [...verts[i].values()], B = [...verts[i + 1].values()], near = (P, Q) => P.filter((p) => Q.some((q) => p.distanceToSquared(q) < 0.05 ** 2)), both = [...near(A, B), ...near(B, A)];
    if (both.length < 6) throw new Error(`segments ${i + 1} and ${i + 2} do not touch`);
    return new THREE.Plane().setFromNormalAndCoplanarPoint(mid[i + 1].clone().sub(mid[i]).normalize(), mean(both)); });
  const out = names.map(() => ({ pos: [], nor: [] }));
  const emit = (poly, i) => { for (let k = 2; k < poly.length; k++) for (const v of [poly[0], poly[k - 1], poly[k]]) { out[i].pos.push(...v.p); out[i].nor.push(...v.n); } };
  const cut = (poly, pl, keep) => { const r = []; poly.forEach((a, k) => { const b = poly[(k + 1) % poly.length], da = pl.distanceToPoint(a.p) * keep, db = pl.distanceToPoint(b.p) * keep; if (da >= 0) r.push(a); if (da * db < 0) { const t = da / (da - db); r.push({ p: a.p.clone().lerp(b.p, t), n: a.n.clone().lerp(b.n, t).normalize() }); } }); return r; };
  names.forEach((n, i) => { const { pos, nor } = src.get(n)[0];
    for (let t = 0; t < pos.length; t += 9) {
      const tri = [0, 3, 6].map((o) => ({ p: new THREE.Vector3().fromArray(pos, t + o), n: new THREE.Vector3().fromArray(nor, t + o) }));
      for (let s = Math.max(0, i - 1); s <= Math.min(29, i + 1); s++) { let poly = tri; if (s > 0) poly = cut(poly, planes[s - 1], 1); if (s < 29 && poly.length) poly = cut(poly, planes[s], -1); if (poly.length > 2) emit(poly, s); }
    } });
  names.forEach((n, i) => { const e = src.get(n)[0]; e.pos = new Float32Array(out[i].pos); e.nor = new Float32Array(out[i].nor); });
}
