// A smooth, light outline of one hemisphere, for showing the brain faintly around deeper parts. Sulci are closed on purpose: a see-through folded cortex is unreadable.
import { blur, surface } from './atlas.mjs';
const STEP = 0.2, PAD = 7, CLOSE = 3; // cm, cells, cells
export function shell(points) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of points) for (let i = 0; i < p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p[i]); hi[i % 3] = Math.max(hi[i % 3], p[i]); }
  const d = lo.map((l, j) => Math.ceil((hi[j] - l) / STEP) + 2 * PAD + 1), size = d[0] * d[1] * d[2], near = new Uint8Array(size), at = (x, y, z) => x + d[0] * (y + d[1] * z);
  const ball = []; for (let x = -CLOSE; x <= CLOSE; x++) for (let y = -CLOSE; y <= CLOSE; y++) for (let z = -CLOSE; z <= CLOSE; z++) if (x * x + y * y + z * z <= CLOSE * CLOSE) ball.push(at(x, y, z));
  const hit = new Set(); for (const p of points) for (let i = 0; i < p.length; i += 3) hit.add(at(...[0, 1, 2].map((j) => Math.round((p[i + j] - lo[j]) / STEP) + PAD)));
  for (const h of hit) for (const b of ball) near[h + b] = 1;
  const out = new Uint8Array(size), stack = [0]; out[0] = 1; // everything reachable from the corner is outside
  while (stack.length) { const k = stack.pop(), x = k % d[0], y = Math.floor(k / d[0]) % d[1], z = Math.floor(k / d[0] / d[1]); for (const [X, Y, Z] of [[x + 1, y, z], [x - 1, y, z], [x, y + 1, z], [x, y - 1, z], [x, y, z + 1], [x, y, z - 1]]) if (X >= 0 && Y >= 0 && Z >= 0 && X < d[0] && Y < d[1] && Z < d[2]) { const q = at(X, Y, Z); if (!out[q] && !near[q]) { out[q] = 1; stack.push(q); } } }
  const fill = new Float32Array(size).fill(1); for (let k = 0; k < size; k++) if (out[k]) for (const b of ball) if (k + b >= 0 && k + b < size) fill[k + b] = 0; // shrink back by the same amount
  const g = surface(blur(fill, d, 1.6), d, 0.5), pos = new Float32Array(g.pos.length); for (let i = 0; i < pos.length; i++) pos[i] = (g.pos[i] - PAD) * STEP + lo[i % 3];
  return { pos, idx: new Uint32Array(g.idx) };
}
