// Loads the Z-Anatomy FBX in Node and restores the original (dotted) object names,
// which three's FBXLoader strips. Every FBX node keeps its numeric ID on the object.
import fs from 'node:fs';
globalThis.window ??= globalThis;
globalThis.self ??= globalThis;
globalThis.document ??= { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {} }) };
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');

/** Map of FBX Model id -> original name, read from the binary "Model" records. */
export function readModelNames(buf) {
  const names = new Map();
  const version = buf.readUInt32LE(23);
  const wide = version >= 7500;
  const head = wide ? 25 : 13;
  const num = (o) => (wide ? Number(buf.readBigUInt64LE(o)) : buf.readUInt32LE(o));
  const w = wide ? 8 : 4;
  const walk = (start, end, depth) => {
    let o = start;
    while (o + head <= end) {
      const next = num(o);
      if (!next) return;
      const nProps = num(o + w), propLen = num(o + 2 * w), nameLen = buf[o + 3 * w];
      const name = buf.toString('latin1', o + head, o + head + nameLen);
      const p = o + head + nameLen;
      if (depth === 0 && name === 'Objects') walk(p + propLen, next, 1);
      if (depth === 1 && name === 'Model' && nProps >= 2 && buf[p] === 0x4c /* L */ && buf[p + 9] === 0x53 /* S */) {
        const id = Number(buf.readBigInt64LE(p + 1));
        const len = buf.readUInt32LE(p + 10);
        names.set(id, buf.toString('utf8', p + 14, p + 14 + len).split('\0')[0]);
      }
      o = next;
    }
  };
  walk(27, buf.length, 0);
  return names;
}

export function loadFbx(path) {
  const buf = fs.readFileSync(path);
  const names = readModelNames(buf);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const root = new FBXLoader().parse(ab, '');
  let restored = 0;
  root.traverse((o) => {
    const n = names.get(o.ID);
    if (n !== undefined) { o.userData.source = n; restored++; } else o.userData.source = o.name;
  });
  root.updateMatrixWorld(true);
  return { root, names, restored };
}
