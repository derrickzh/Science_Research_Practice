// Owns the 3D scene: loads meshes, paints them, moves the camera, and answers "what is under the pointer?".
import * as THREE from 'three';
import CameraControls from 'camera-controls';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import type { MeshInfo, PartCamera } from '../data/types';
import { Materials, type Paint, type Theme } from './materials';

CameraControls.install({ THREE });

interface Entry { id: string; mesh: THREE.Mesh; pre: THREE.Mesh; center: THREE.Vector3; box: THREE.Box3; file: string; layer: string; paint: Paint | null }
export type Look = Map<string, Paint>;
export interface View { dir: [number, number, number]; target: [number, number, number]; radius: number; zoom?: number | [wide: number, tall: number]; alone?: boolean; secret?: boolean } // alone: frame just this, not the model around it. secret: the place is the answer, so zooming in must not lead there
export interface Label { id: string; x: number; y: number }

const zoomIn = ({ zoom = 1 }: View, aspect: number) => (typeof zoom === 'number' ? zoom : zoom[aspect < 1 ? 1 : 0]);
const FOV = 30, BRAIN = new THREE.Vector3(0, 162.5, -0.4);
export const SHELL = ['shell.l', 'shell.r']; // light outline of the brain

export class Stage {
  private entries = new Map<string, Entry>();
  private loading = new Map<string, Promise<void>>();
  private loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  readonly materials: Materials;
  readonly controls: CameraControls;
  look: Look = new Map(); private hover: string[] = []; private apart = 0;
  private lights: { hemi: THREE.HemisphereLight; key: THREE.DirectionalLight };
  private last: (() => { target: THREE.Vector3; position: THREE.Vector3 }) | null = null; private focus: View['target'] | null = null; private home = new THREE.Vector3(); private furthest = 900; private grabbed = false; private middles = new Map<string, THREE.Vector3>(); private pad = { right: 0, bottom: 0 }; private moved = false;
  private frameHooks = new Set<() => void>(); private restHooks = new Set<() => void>();
  private ray = new THREE.Raycaster();
  frames = 0; reducedMotion = false;

  constructor(private gl: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, private meshes: Record<string, MeshInfo>, theme: Theme, private invalidate: () => void) {
    this.materials = new Materials(theme);
    camera.fov = FOV; camera.near = 0.1; camera.far = 2000; camera.updateProjectionMatrix();
    this.controls = new CameraControls(camera, gl.domElement);
    Object.assign(this.controls, { smoothTime: 0.28, draggingSmoothTime: 0.06, minDistance: 1, maxDistance: 900, dollyToCursor: true, dollySpeed: 0.6 });
    this.setTool('rotate');
    this.controls.touches.two = CameraControls.ACTION.TOUCH_DOLLY_TRUCK;
    for (const e of ['controlstart', 'control', 'wake', 'transitionstart', 'update'] as const) this.controls.addEventListener(e, () => this.invalidate());
    this.controls.addEventListener('controlstart', () => { this.moved = this.grabbed = true; });
    this.controls.addEventListener('rest', () => this.restHooks.forEach((f) => f()));
    this.lights = { hemi: new THREE.HemisphereLight(), key: new THREE.DirectionalLight() };
    scene.add(this.lights.hemi, this.lights.key, this.lights.key.target);
    this.ray.firstHitOnly = true;
    this.setTheme(theme);
  }
  dispose() { this.controls.dispose(); }

  // ---------- frame ----------
  tick(delta: number) {
    this.frames++;
    const moving = this.controls.update(Math.min(delta, 0.1));
    this.lightsFollow();
    this.frameHooks.forEach((f) => f());
    if (moving) this.invalidate();
  }
  onFrame(f: () => void) { this.frameHooks.add(f); return () => { this.frameHooks.delete(f); }; }
  onRest(f: () => void) { this.restHooks.add(f); return () => { this.restHooks.delete(f); }; }
  private lightsFollow(cam: THREE.Camera = this.camera) {
    const { key } = this.lights;
    key.position.set(-2, 3, 1.2).applyQuaternion(cam.quaternion).add(cam.position);
    key.target.position.copy(cam.position).add(cam.getWorldDirection(new THREE.Vector3())); key.target.updateMatrixWorld();
  }

  // ---------- loading ----------
  load(file: string): Promise<void> {
    let p = this.loading.get(file);
    if (!p) { p = this.read(file); this.loading.set(file, p); p.catch(() => this.loading.delete(file)); }
    return p;
  }
  private async read(file: string) {
    const gltf = await this.loader.parseAsync(await model(file), ''), shell = file === 'shell', body = file === 'overview', all = new THREE.Box3();
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const src: string = o.userData.src ?? o.parent?.userData.src ?? o.name ?? '', id = body ? `body/${src || o.parent?.name}` : src;
      if (this.entries.has(id)) return;
      const geo = bake(o.geometry as THREE.BufferGeometry, o.matrixWorld);
      geo.computeBoundingBox();
      const mesh = new THREE.Mesh(geo), pre = new THREE.Mesh(geo, this.materials.depthOnly), box = geo.boundingBox!;
      mesh.name = id; mesh.raycast = acceleratedRaycast; mesh.visible = false; pre.visible = false; pre.raycast = () => {};
      mesh.add(pre); this.scene.add(mesh); all.union(box);
      this.entries.set(id, { id, mesh, pre, center: box.getCenter(new THREE.Vector3()), box, file, layer: shell ? 'cortex' : body ? (/(limb|trunk)$/.test(id) ? 'nerves' : 'body') : this.meshes[id]?.layer ?? 'deep', paint: null });
    });
    this.middles.set(file, all.getCenter(new THREE.Vector3())); this.spread(this.apart); this.repaint();
  }
  has(id: string) { return this.entries.has(id); }

  // ---------- paint ----------
  paint(look: Look) { this.look = look; this.repaint(); }
  setHover(ids: string[]) { if (ids.join() === this.hover.join()) return; this.hover = ids; this.repaint(); }
  setTheme(theme: Theme) {
    this.materials.setTheme(theme); const c = this.materials.colors;
    this.scene.background = new THREE.Color(c.bg);
    this.lights.hemi.color.set(c.sky); this.lights.hemi.groundColor.set(c.ground); this.lights.hemi.intensity = c.hemi; this.lights.key.intensity = c.key;
    this.repaint();
  }
  private repaint() {
    const hover = new Set(this.hover);
    for (const e of this.entries.values()) {
      const p = this.look.get(e.id) ?? null; e.paint = p; e.mesh.visible = !!p; e.pre.visible = p?.kind === 'ghost';
      if (!p) continue;
      e.mesh.material = this.materials.get(p, e.layer === 'nerves', hover.has(e.id));
      const far = e.id.startsWith('shell') || e.layer === 'cortex' ? 10 : 0; // the outer shell goes over faded inner parts
      e.mesh.renderOrder = p.kind === 'ghost' ? far + 6 : 0; e.pre.renderOrder = far + 5;
    }
    this.invalidate();
  }

  // ---------- pull apart ----------
  spread(amount: number) {
    this.apart = amount;
    for (const e of this.entries.values()) {
      if (e.layer === 'body' || e.id.includes('/') || e.id.startsWith('shell')) continue;
      const brain = e.box.max.y >= 150 && e.layer !== 'cord', from = brain ? BRAIN : this.middles.get(e.file)!; // long nerves move less, or they would leave the picture
      e.mesh.position.copy(e.center).sub(from).multiplyScalar(amount * (brain ? 1.4 : e.layer === 'nerves' ? 0.35 : 0.8));
    }
    this.invalidate();
  }

  // ---------- camera ----------
  setTool(tool: 'rotate' | 'pan') {
    const A = CameraControls.ACTION;
    this.controls.mouseButtons.left = tool === 'pan' ? A.TRUCK : A.ROTATE;
    this.controls.touches.one = tool === 'pan' ? A.TOUCH_TRUCK : A.TOUCH_ROTATE;
  }
  private distance(v: View, aspect: number) { return v.radius / Math.sin(THREE.MathUtils.degToRad(FOV / 2)) / zoomIn(v, aspect) / Math.min(1, aspect); }
  private place(v: View, aspect: number) {
    const d = new THREE.Vector3(...v.dir).normalize(); if (Math.abs(d.y) > 0.98) d.z += 0.02; // keeps "up" steady when looking straight down or up
    const target = new THREE.Vector3(...v.target);
    return { target, position: target.clone().addScaledVector(d.normalize(), this.distance(v, aspect)) };
  }
  /** Look at one structure from its best side. The whole model is shown, in the middle, as long as the structure is at least `zoom` of the picture that way. A smaller one is moved closer to, but the model still fills the picture. */
  view(v: View, animate = true) { this.go(() => this.frame(v.alone ? [] : [...this.look].filter(([, p]) => p.kind !== 'ghost').map(([id]) => id), v.dir, 0.9, v), animate, v.secret ? null : v.target); }
  /** Frame these meshes from one side, in the middle and as large as the picture allows. They must have been loaded. */
  fit(ids: string[], dir: View['dir'], animate = true, fill = 0.88) { this.go(() => this.frame(ids, dir, fill), animate, null); }
  /** Back to how this was first shown. */
  recenter() { if (this.last) this.go(this.last, true, this.focus); }
  private frame(ids: string[], dir: View['dir'], fill: number, near?: View) {
    const c = this.gl.domElement, w = c.clientWidth || 1, h = c.clientHeight || 1, free = { w: Math.max(80, w - this.pad.right), h: Math.max(80, h - this.pad.bottom) }; // what panels leave free
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), ty = (tan * free.h) / h, tx = (tan * free.w) / h, d = new THREE.Vector3(...dir).normalize(); if (Math.abs(d.y) > 0.98) d.z += 0.02; d.normalize(); // keeps "up" steady when looking straight down or up
    const cam = new THREE.PerspectiveCamera(); cam.position.copy(d); cam.lookAt(0, 0, 0); const turn = cam.quaternion.clone().invert(), back = cam.quaternion, points: THREE.Vector3[] = [], box = new THREE.Box3();
    for (const id of ids) { const e = this.entries.get(id), pos = e?.mesh.geometry.getAttribute('position'); if (!pos) continue; for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 200))) { const p = new THREE.Vector3().fromBufferAttribute(pos, i).applyQuaternion(turn); points.push(p); box.expandByPoint(p); } }
    const part = near && new THREE.Vector3(...near.target).applyQuaternion(turn), close = near ? near.radius / zoomIn(near, tx / ty) / Math.min(tx, ty) : Infinity;
    const at = (box.isEmpty() ? part ?? BRAIN.clone().applyQuaternion(turn) : box.getCenter(new THREE.Vector3())).clone(); let far = box.isEmpty() ? (near ? close : 8 / Math.min(tx, ty)) : box.getSize(new THREE.Vector3()).length();
    const edges = () => { const e = { l: Infinity, r: -Infinity, b: Infinity, t: -Infinity }; for (const p of points) { const z = Math.max(far * 0.15, far - (p.z - at.z)), x = (p.x - at.x) / z / tx, y = (p.y - at.y) / z / ty; if (x < e.l) e.l = x; if (x > e.r) e.r = x; if (y < e.b) e.b = y; if (y > e.t) e.t = y; } return e; };
    if (points.length) for (let i = 0; i < 8; i++) { const e = edges(); at.x += ((e.l + e.r) / 2) * far * tx; at.y += ((e.b + e.t) / 2) * far * ty; far *= Math.max(e.r - e.l, e.t - e.b) / 2 / fill; }
    if (part && points.length && close < far - (part.z - at.z)) {
      far = close; at.copy(part); // too small in the whole model: go closer, then slide so that no more of the picture is empty than needed
      const slide = (lo: number, hi: number) => (hi - lo <= 1.8 ? (lo + hi) / 2 : lo > -0.9 ? lo + 0.9 : hi < 0.9 ? hi - 0.9 : 0), keep = (p: number, room: number) => Math.min(room, Math.max(-room, p));
      const reach = near!.radius / far, most = { x: Math.max(0, Math.min(0.5, 0.85 - reach / tx)), y: Math.max(0, Math.min(0.5, 0.85 - reach / ty)) }; // the structure itself stays well inside
      for (let i = 0; i < 4; i++) { const e = edges(); at.x += slide(e.l, e.r) * far * tx; at.y += slide(e.b, e.t) * far * ty; at.x = part.x - keep((part.x - at.x) / far / tx, most.x) * far * tx; at.y = part.y - keep((part.y - at.y) / far / ty, most.y) * far * ty; }
    }
    const target = at.applyQuaternion(back); return { target, position: target.clone().addScaledVector(d, far) };
  }
  private go(last: NonNullable<Stage['last']>, animate: boolean, focus: View['target'] | null) {
    this.last = last; this.moved = this.grabbed = false; this.focus = focus;
    const { target: t, position: p } = last(); this.home = t; this.furthest = p.distanceTo(t) * 4;
    void this.controls.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, animate && !this.reducedMotion);
    if (!animate || this.reducedMotion) { this.controls.update(0); this.lightsFollow(); }
    this.invalidate();
  }
  /** Keep the subject clear of a panel that covers the right or bottom of the view (pixels). */
  inset(right: number, bottom: number) {
    const same = this.pad.right === right && this.pad.bottom === bottom; this.pad = { right, bottom }; this.applyInset();
    if (!same && this.last && !this.moved) this.go(this.last, true, this.focus);
  }
  private applyInset() {
    const { right, bottom } = this.pad, c = this.gl.domElement, w = c.clientWidth, h = c.clientHeight;
    if (right || bottom) this.camera.setViewOffset(w, h, right / 2, bottom / 2, w, h); else this.camera.clearViewOffset();
    this.invalidate();
  }
  /** After the canvas changes size: frame the same thing again, unless I have moved the camera myself. */
  refit() { this.applyInset(); if (this.last && !this.moved) this.go(this.last, false, this.focus); this.invalidate(); }
  turn(azimuth: number, polar: number) { this.moved = true; void this.controls.rotate(azimuth, polar, !this.reducedMotion); this.invalidate(); }
/** Steps closer or back. Closer goes toward the lit structure, back returns to the middle of the model, unless I have moved the view by hand. */
  zoomBy(f: number) {
    this.moved = true; const { controls } = this, t = controls.getTarget(new THREE.Vector3()), p = controls.getPosition(new THREE.Vector3()).sub(t), far = p.length(), to = Math.min(this.furthest, Math.max(0.8, far * f)), k = to / far;
    if (!this.grabbed) { if (k < 1 && this.focus) { const c = new THREE.Vector3(...this.focus); t.sub(c).multiplyScalar(k).add(c); } else if (k > 1) t.sub(this.home).divideScalar(k).add(this.home); }
    p.multiplyScalar(k).add(t); void controls.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, !this.reducedMotion); this.invalidate();
  }
  /** Where the camera stands, in words. */
  facing(): string {
    const d = this.camera.position.clone().sub(this.controls.getTarget(new THREE.Vector3())).normalize(), out: string[] = [];
    if (d.y > 0.5) out.push('above'); else if (d.y < -0.5) out.push('below');
    if (Math.abs(d.z) > 0.38) out.push(d.z > 0 ? 'the front' : 'the back');
    if (Math.abs(d.x) > 0.38) out.push(d.x > 0 ? 'the left' : 'the right');
    return out.length ? `Seen from ${out.join(' and ').replace(/ and (?=.* and )/, ', ')}` : 'Seen from the front';
  }

  // ---------- pointer ----------
  private solid() { return [...this.entries.values()].filter((e) => e.paint && e.paint.kind !== 'ghost').map((e) => { const g = e.mesh.geometry; g.boundsTree ??= new MeshBVH(g); return e.mesh; }); }
  private cast(x: number, y: number) { this.ray.setFromCamera(new THREE.Vector2(x, y), this.camera); return this.ray.intersectObjects(this.solid(), false)[0]; }
  /** Like pick, but forgives a near miss of `slack` pixels, because a nerve can be thinner than a fingertip. Structures in `wanted` win over what is beside them. */
  pickNear(x: number, y: number, slack: number, wanted: string[] = []): string | null {
    const hit = this.pick(x, y); if (hit && (!wanted.length || wanted.includes(hit))) return hit;
    let near: string | null = null;
    for (let r = slack / 4; r <= slack; r += slack / 4) for (let k = 0; k < 16; k++) { const id = this.pick(x + r * Math.cos((k * Math.PI) / 8), y + r * Math.sin((k * Math.PI) / 8)); if (id && wanted.includes(id)) return id; near ??= id; }
    return hit ?? near;
  }
  /** Mesh under a point given in client pixels. Faded structures let the click through. */
  pick(clientX: number, clientY: number): string | null {
    const r = this.gl.domElement.getBoundingClientRect(); this.scene.updateMatrixWorld();
    return this.cast(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1)?.object.name ?? null;
  }

  // ---------- labels ----------
  /** For each part, a point on its surface that can really be seen. */
  anchors(parts: { id: string; meshes: string[] }[]): Map<string, THREE.Vector3> {
    const out = new Map<string, THREE.Vector3>(), v = new THREE.Vector3(); this.scene.updateMatrixWorld();
    for (const p of parts) {
      const ids = [...p.meshes].sort((a, b) => Number(a.endsWith('.r')) - Number(b.endsWith('.r')));
      search: for (const id of ids) {
        const e = this.entries.get(id); if (!e?.paint || e.paint.kind === 'ghost') continue;
        const pos = e.mesh.geometry.getAttribute('position'), tries = [e.center.clone().add(e.mesh.position)];
        for (let k = 0; k < 10; k++) tries.push(new THREE.Vector3().fromBufferAttribute(pos, Math.floor((pos.count * (k + 0.5)) / 10)).add(e.mesh.position));
        for (const t of tries) { v.copy(t).project(this.camera); if (Math.abs(v.x) > 0.96 || Math.abs(v.y) > 0.96) continue; const hit = this.cast(v.x, v.y); if (hit && p.meshes.includes(hit.object.name)) { out.set(p.id, hit.point.clone()); break search; } }
      }
    }
    return out;
  }
  screen(p: THREE.Vector3) { const v = p.clone().project(this.camera), c = this.gl.domElement; return { x: ((v.x + 1) / 2) * c.clientWidth, y: ((1 - v.y) / 2) * c.clientHeight }; }

  // ---------- small pictures and checks ----------
  /** Draw another look from another angle into a small picture, without touching the main view. */
  snapshot(look: Look, view: View, width: number, height: number): ImageData {
    const keep = { look: this.look, hover: this.hover, position: this.scene.background }, cam = new THREE.PerspectiveCamera(FOV, width / height, 0.1, 2000), { target, position } = this.place(view, width / height);
    cam.position.copy(position); cam.lookAt(target); cam.updateMatrixWorld();
    this.hover = []; this.look = look; this.repaint(); this.lightsFollow(cam);
    const px = this.read2D(cam, width, height, 4);
    this.look = keep.look; this.hover = keep.hover; this.repaint(); this.lightsFollow();
    const img = new ImageData(width, height); for (let y = 0; y < height; y++) img.data.set(px.subarray((height - 1 - y) * width * 4, (height - y) * width * 4), y * width * 4);
    return img;
  }
  /** Where a point falls in such a picture, in its pixels. */
  spotIn(view: View, width: number, height: number, point: View['target']) {
    const cam = new THREE.PerspectiveCamera(FOV, width / height, 0.1, 2000), { target, position } = this.place(view, width / height); cam.position.copy(position); cam.lookAt(target); cam.updateMatrixWorld();
    const v = new THREE.Vector3(...point).project(cam); return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height };
  }
  private read2D(cam: THREE.Camera, width: number, height: number, samples: number) {
    const rt = new THREE.WebGLRenderTarget(width, height, { samples, colorSpace: THREE.SRGBColorSpace }), px = new Uint8Array(width * height * 4);
    this.gl.setRenderTarget(rt); this.gl.render(this.scene, cam); this.gl.readRenderTargetPixels(rt, 0, 0, width, height, px); this.gl.setRenderTarget(null); rt.dispose();
    return px;
  }
  /** How many pixels of these meshes really show in the current view, and how many would with nothing in the way. Used by the automated check. */
  measure(ids: string[]) {
    const mine = new Set(ids), white = new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.DoubleSide }), black = new THREE.MeshBasicMaterial({ color: '#000', side: THREE.DoubleSide });
    const bg = this.scene.background; this.scene.background = new THREE.Color('#000');
    const c = this.gl.domElement, w = c.clientWidth, h = c.clientHeight, all = [...this.entries.values()].filter((e) => e.paint);
    const count = () => { const px = this.read2D(this.camera, w, h, 0); let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i]! > 127) n++; return n; };
    for (const e of all) { e.pre.visible = false; e.mesh.visible = e.paint!.kind !== 'ghost'; e.mesh.material = mine.has(e.id) ? white : black; }
    const seen = count(); for (const e of all) e.mesh.visible = mine.has(e.id); const alone = count();
    this.scene.background = bg; white.dispose(); black.dispose(); this.repaint();
    return { seen, alone, width: w, height: h };
  }
  info() { const { render, memory } = this.gl.info; return { calls: render.calls, triangles: render.triangles, geometries: memory.geometries, frames: this.frames }; }
}

async function model(file: string): Promise<ArrayBuffer> {
  const packed = !!import.meta.env.VITE_PACKED, res = await fetch(`${import.meta.env.BASE_URL}assets/${file}.glb${packed ? '.json' : ''}`); // see tools/page.mjs
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  if (!packed) return res.arrayBuffer();
  const text = atob(((await res.json()) as { glb: string }).glb), bytes = new Uint8Array(text.length); for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes.buffer;
}

/** Unpack the compressed, quantized vertices into plain body-space centimeters. */
function bake(src: THREE.BufferGeometry, m: THREE.Matrix4) {
  const p = src.getAttribute('position'), n = src.getAttribute('normal'), pos = new Float32Array(p.count * 3), nor = new Float32Array(p.count * 3), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(pos, i * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(nor, i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const idx = src.getIndex(); if (idx) g.setIndex(new THREE.BufferAttribute(Uint32Array.from(idx.array), 1));
  return g;
}

/** Small parts keep some surroundings for orientation; large ones may fill the frame. */
export const partView = (c: PartCamera, zoom = Math.min(0.92, 0.75 + Math.max(0, c.radius - 1.8) * 0.06)): View => ({ dir: c.dir, target: c.target, radius: c.radius, zoom });
