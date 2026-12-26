// Dev-only renderer used by the screenshot scripts: window.shot({files, color, hide, dir, fit, ...})
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
document.body.append(r.domElement);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = {};
window.shot = async ({ files, colors = [], base = 0x8b95a5, faint = [], only, hide, dir = [1, 0.2, 0.4], fit, zoom = 1, w = 1100, h = 800, bg = 0x11151c }) => {
  r.setPixelRatio(1); r.setSize(w, h);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg);
  const re = (s) => new RegExp(s);
  const box = new THREE.Box3(); let n = 0;
  for (const f of files) {
    const g = (cache[f] ??= await loader.loadAsync(f)).scene.clone(true);
    g.updateMatrixWorld(true);
    g.traverse((o) => {
      if (!o.isMesh) return;
      const name = o.userData.src ?? (o.parent?.name && !o.name ? o.parent.name : o.name);
      if ((only && !re(only).test(name)) || (hide && re(hide).test(name))) { o.visible = false; return; }
      const c = colors.find(([p]) => re(p).test(name));
      const ft = !c && faint.some((p) => re(p).test(name));
      o.material = new THREE.MeshStandardMaterial({ color: c ? c[1] : base, roughness: 0.75, side: THREE.DoubleSide, transparent: ft, opacity: ft ? 0.12 : 1, depthWrite: !ft });
      if (!fit || re(fit).test(name)) box.expandByObject(o);
      n++;
    });
    scene.add(g);
  }
  const s = box.getBoundingSphere(new THREE.Sphere());
  const d = new THREE.Vector3(...dir).normalize();
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.01, 2000);
  cam.position.copy(s.center).addScaledVector(d, (s.radius / Math.sin(Math.PI / 12)) / zoom);
  if (Math.abs(d.y) > 0.95) cam.up.set(0, 0, d.y > 0 ? 1 : -1);
  cam.lookAt(s.center);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445066, 1.6));
  const l = new THREE.DirectionalLight(0xffffff, 2.2); l.position.copy(cam.position).add(new THREE.Vector3(3, 8, 3)); l.target.position.copy(s.center); scene.add(l, l.target);
  r.render(scene, cam);
  return { n, tris: r.info.render.triangles, calls: r.info.render.calls };
};
window.ready = true;
