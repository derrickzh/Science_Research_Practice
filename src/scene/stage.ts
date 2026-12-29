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
export interface View { dir: [number, number, number]; target: [number, number, number]; radius: number; zoom?: number }
export interface Label { id: string; x: number; y: number }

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
  private last: ((aspect: number) => View) | null = null; private middles = new Map<string, THREE.Vector3>(); private pad = { right: 0, bottom: 0 }; private moved = false;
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
    this.controls.addEventListener('controlstart', () => { this.moved = true; });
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
  private distance({ radius, zoom = 1 }: View, aspect: number) { return radius / Math.sin(THREE.MathUtils.degToRad(FOV / 2)) / zoom / Math.min(1, aspect); }
  private place(v: View, aspect: number) {
    const d = new THREE.Vector3(...v.dir).normalize(); if (Math.abs(d.y) > 0.98) d.z += 0.02; // keeps "up" steady when looking straight down or up
    const target = new THREE.Vector3(...v.target);
    return { target, position: target.clone().addScaledVector(d.normalize(), this.distance(v, aspect)) };
  }
  view(v: View, animate = true) { this.go(() => v, animate); }
  /** Frame these meshes from one side, as large as the picture allows. They must have been loaded. */
  fit(ids: string[], dir: View['dir'], animate = true, zoom = 0.86) { this.go((aspect) => this.around(ids, dir, aspect, zoom), animate); }
  private around(ids: string[], dir: View['dir'], aspect: number, zoom: number): View {
    const cam = new THREE.PerspectiveCamera(), d = new THREE.Vector3(...dir).normalize(), box = new THREE.Box3(), v = new THREE.Vector3();
    cam.position.copy(d); cam.lookAt(0, 0, 0); const turn = cam.quaternion.clone().invert(); // measured across the line of sight, on the shapes themselves and not on their boxes
    for (const id of ids) { const e = this.entries.get(id), pos = e?.mesh.geometry.getAttribute('position'); if (!pos) continue; for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 300))) box.expandByPoint(v.fromBufferAttribute(pos, i).applyQuaternion(turn)); }
    if (box.isEmpty()) return { dir, target: BRAIN.toArray(), radius: 8 };
    const c = box.getCenter(new THREE.Vector3()), s = box.getSize(v).multiplyScalar(0.5), tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), far = Math.max(s.y, s.x / aspect) / tan / zoom + s.z;
    return { dir, target: c.applyQuaternion(turn.invert()).toArray(), radius: far * Math.sin(THREE.MathUtils.degToRad(FOV / 2)) * Math.min(1, aspect) };
  }
  private go(last: (aspect: number) => View, animate: boolean) {
    this.last = last; this.moved = false;
    const c = this.gl.domElement, w = c.clientWidth || 1, h = c.clientHeight || 1, free = { w: Math.max(80, w - this.pad.right), h: Math.max(80, h - this.pad.bottom) }, aspect = this.camera.aspect;
    // Panels leave less room than the canvas has: step back until the subject fits in what is left.
    const v = last(aspect), { target: t, position: p } = this.place(v, aspect), size = (v.zoom ?? 1) * Math.min(1, aspect), room = 0.92 * Math.min(free.w, free.h) / h;
    if ((this.pad.right || this.pad.bottom) && size > room) p.sub(t).multiplyScalar(size / room).add(t);
    void this.controls.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, animate && !this.reducedMotion);
    if (!animate || this.reducedMotion) { this.controls.update(0); this.lightsFollow(); }
    this.invalidate();
  }
  /** Keep the subject clear of a panel that covers the right or bottom of the view (pixels). */
  inset(right: number, bottom: number) {
    const same = this.pad.right === right && this.pad.bottom === bottom; this.pad = { right, bottom }; this.applyInset();
    if (!same && this.last && !this.moved) this.go(this.last, true);
  }
  private applyInset() {
    const { right, bottom } = this.pad, c = this.gl.domElement, w = c.clientWidth, h = c.clientHeight;
    if (right || bottom) this.camera.setViewOffset(w, h, right / 2, bottom / 2, w, h); else this.camera.clearViewOffset();
    this.invalidate();
  }
  /** After the canvas changes size: frame the same thing again, unless I have moved the camera myself. */
  refit() { this.applyInset(); if (this.last && !this.moved) this.go(this.last, false); this.invalidate(); }
  turn(azimuth: number, polar: number) { this.moved = true; void this.controls.rotate(azimuth, polar, !this.reducedMotion); this.invalidate(); }
  zoomBy(f: number) { this.moved = true; void this.controls.dollyTo(this.controls.distance * f, !this.reducedMotion); this.invalidate(); }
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
  /** Mesh under a point given in client pixels. Faded structures let the click through. */
  /** Like pick, but forgives a near miss of `slack` pixels, because a nerve can be thinner than a fingertip. Structures in `wanted` win over what is beside them. */
  pickNear(x: number, y: number, slack: number, wanted: string[] = []): string | null {
    const hit = this.pick(x, y); if (hit && (!wanted.length || wanted.includes(hit))) return hit;
    let near: string | null = null;
    for (let r = slack / 4; r <= slack; r += slack / 4) for (let k = 0; k < 16; k++) { const id = this.pick(x + r * Math.cos((k * Math.PI) / 8), y + r * Math.sin((k * Math.PI) / 8)); if (id && wanted.includes(id)) return id; near ??= id; }
    return hit ?? near;
  }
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
