// Dev-only: draws a part the way practice mode will (target lit, rest dimmed, blockers faded).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
document.body.append(r.domElement);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const A = '/public/assets/', cache = {};
const data = await (await fetch(A + 'parts.json')).json();
const load = async (f) => (cache[f] ??= loader.loadAsync(`${A}${f}.glb`));
// Nerves are thin: push vertices out along the normal so they never drop below a pixel or two.
const grow = (m, k) => { if (k) m.onBeforeCompile = (s) => { s.uniforms.k = { value: k }; s.vertexShader = 'uniform float k;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position;').replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0); mvPosition.xyz += normalize(normalMatrix * normal) * k * -mvPosition.z; gl_Position = projectionMatrix * mvPosition;`); }; return m; };
const setup = (dir, target, radius, w, h, zoom = 1) => {
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.05, 1000), d = new THREE.Vector3(...dir).normalize(), t = new THREE.Vector3(...target);
  if (Math.abs(d.y) > 0.98) cam.up.set(0, 0, -Math.sign(d.y));
  cam.position.copy(t).addScaledVector(d, Math.max(radius / Math.sin(Math.PI / 12) / zoom, 0.6)); cam.lookAt(t); return cam;
};
const light = (scene, cam) => { scene.add(new THREE.HemisphereLight(0xffffff, 0x39435a, 1.5)); const l = new THREE.DirectionalLight(0xffffff, 2.3); l.position.set(-2, 3, 1).applyQuaternion(cam.quaternion).add(cam.position); l.target.position.copy(cam.position).add(cam.getWorldDirection(new THREE.Vector3())); scene.add(l, l.target); };
const LAYER = { cortex: 0xc9a9a0, deep: 0x8fb0d8, meninges: 0x86c2b4, brainstem: 0xd6b77c, cord: 0xb7a4d9, nerves: 0xe0cf73 };
window.unitIds = data.units.map((u) => u.id); window.partIds = data.parts.map((p) => p.id);

window.showPart = async ({ id, w = 1200, h = 800, zoom = 0.62, bg = 0x10141b, measure = false }) => {
  const p = data.parts.find((q) => q.id === id), u = data.units.find((q) => q.id === p.unit), nerve = p.thin;
  r.setPixelRatio(devicePixelRatio); r.setSize(w, h); const scene = new THREE.Scene(); scene.background = new THREE.Color(measure ? 0 : bg);
  const cam = setup(p.camera.dir, p.camera.target, p.camera.radius, w, h, zoom);
  const solid = new Set(u.solid), target = new Set(p.meshes), fade = new Set(p.camera.fade), hide = new Set(p.camera.hide ?? []), k = nerve ? 0.0016 : 0;
  const mk = (o, k) => grow(measure ? new THREE.MeshBasicMaterial({ ...o, side: 2 }) : new THREE.MeshStandardMaterial({ roughness: 0.7, side: 2, ...o }), k);
  const lit = mk({ color: measure ? 0xffffff : 0xffb000, ...(measure ? {} : { emissive: 0x5a3300 }) }, k * 2), dim = mk({ color: measure ? 0 : 0x5b677a }, k), ghost = mk({ color: 0x8fa0b8, transparent: true, opacity: 0.07, depthWrite: false });
  for (const f of u.files) (await load(f)).scene.traverse((o) => { if (!o.isMesh) return; const s = o.userData.src ?? o.parent.userData.src;
    if ((!solid.has(s) && !target.has(s)) || hide.has(s)) return; const m = target.has(s) ? lit : fade.has(s) ? ghost : dim; if (measure && (m === ghost || (m === lit && !p.camera.cutHeight && s.endsWith('.r')))) return; // judge the side the camera aims at
    const c = new THREE.Mesh(o.geometry, m); o.updateWorldMatrix(true, false); c.applyMatrix4(o.matrixWorld); scene.add(c); });
  light(scene, cam); r.render(scene, cam);
  if (!measure) return { fade: fade.size };
  const gl = r.getContext(), px = new Uint8Array(w * h * 4); const count = () => { gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 127) n++; return n; };
  const seen = count(); if (p.camera.cutHeight) return { seen, alone: seen }; scene.traverse((o) => { if (o.isMesh && o.material !== lit) o.visible = false; }); r.render(scene, cam); return { seen, alone: count() };
};
window.measureAll = async (ids) => { const out = []; for (const id of ids) out.push({ id, ...(await window.showPart({ id, w: 480, h: 320, measure: true })) }); return out; };
window.showUnit = async ({ files, dir, target, radius, zoom = 1, w = 1400, h = 900, bg = 0x10141b, ghost = [], hide = [], k = 0, color = "layer", hideRight = false }) => {
  r.setPixelRatio(devicePixelRatio); r.setSize(w, h); const scene = new THREE.Scene(); scene.background = new THREE.Color(bg); const cam = setup(dir, target, radius, w, h, zoom); let i = 0; const box = new THREE.Box3();
  const OV = { 'cortex.l': 'cortex', 'cortex.r': 'cortex', cerebellum: 'brainstem', brainstem: 'brainstem', 'spinal-cord': 'cord' };
  for (const f of files) (await load(f)).scene.traverse((o) => { if (!o.isMesh) return; const s = o.userData.src ?? o.parent.userData.src; if (hide.some((x) => s.startsWith(x)) || (hideRight && s.endsWith(".r"))) return;
    const c0 = new THREE.Color(LAYER[data.meshes[s]?.layer ?? OV[s] ?? 'nerves']); if (color === 'parts') { const hsl = {}; c0.setHSL(((hash(s.replace(/\.[rl]$/, '')) % 360) / 360), 0.5, 0.6); }
    const gh = ghost.includes(f); const m = grow(new THREE.MeshStandardMaterial({ color: gh ? 0x8fa0b8 : c0, roughness: 0.7, side: 2, transparent: gh, opacity: gh ? 0.08 : 1, depthWrite: !gh }), gh ? 0 : k);
    const c = new THREE.Mesh(o.geometry, m); o.updateWorldMatrix(true, false); c.applyMatrix4(o.matrixWorld); scene.add(c); box.expandByObject(c); });
  light(scene, cam); r.render(scene, cam); return { calls: r.info.render.calls, tris: r.info.render.triangles };
};
const hash = (s) => { let h = 7; for (const c of s) h = (h * 131 + c.charCodeAt(0)) >>> 0; return h; };
window.ready = true;
window.sheet = async (ids, cols = 9, w = 260, h = 173) => {
  const c = document.createElement('canvas'); c.width = cols * w; c.height = Math.ceil(ids.length / cols) * (h + 16); const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.font = '12px sans-serif';
  for (const [i, id] of ids.entries()) { await window.showPart({ id, w: w * 2, h: h * 2 }); const X = (i % cols) * w, Y = Math.floor(i / cols) * (h + 16); x.drawImage(r.domElement, X, Y, w - 2, h); x.fillStyle = '#fff'; x.fillText(id.slice(0, 42), X + 3, Y + h + 12); }
  return c.toDataURL('image/png');
};
