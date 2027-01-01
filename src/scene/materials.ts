// A small set of materials shared by every mesh. Nothing here is created per structure.
import * as THREE from 'three';
export type Kind = 'base' | 'dim' | 'lit' | 'miss' | 'ghost';
export interface Paint { kind: Kind; tint?: string }
export type Theme = 'dark' | 'light';

const COLORS = {
  dark: { bg: '#0e1217', base: '#a7b3c4', dim: '#566275', lit: '#ffb000', miss: '#eef2f7', ghost: '#9fb4d0', sky: '#ffffff', ground: '#3a455c', hemi: 1.35, key: 2.2 },
  light: { bg: '#eceff3', base: '#93a1b4', dim: '#b4bfcc', lit: '#f59b00', miss: '#2b3645', ghost: '#5d728f', sky: '#ffffff', ground: '#8d99ab', hemi: 1.7, key: 1.9 },
} as const;
export const LAYER_TINT: Record<Theme, Record<string, string>> = {
  dark: { cortex: '#c3aeb0', deep: '#a3b5cf', brainstem: '#9cc3b5', cord: '#b9acd8', nerves: '#b9cbb0', meninges: '#8fbccb' },
  light: { cortex: '#b08f94', deep: '#8197b8', brainstem: '#6fa08e', cord: '#9584c0', nerves: '#879e7a', meninges: '#5f96a8' },
};

/** How far a part is learned, for the small brain that fills in. */
export const MASTERY_TINT: Record<Theme, { mastered: string; learned: string }> = { dark: { mastered: '#3ecf9a', learned: '#86b3a3' }, light: { mastered: '#128a5d', learned: '#7db39f' } };

/** Push thin nerves out along their normals, so they never drop below a pixel or two on screen. */
const thicken = (m: THREE.Material, k: number) => {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>',
      `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);\n mvPosition.xyz += normalize(normalMatrix * normal) * ${k.toFixed(5)} * -mvPosition.z;\n gl_Position = projectionMatrix * mvPosition;`);
  };
  m.customProgramCacheKey = () => `thin${k}`;
  return m;
};

export class Materials {
  private cache = new Map<string, THREE.Material>();
  readonly depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, side: THREE.DoubleSide });
  constructor(public theme: Theme) {}
  get colors() { return COLORS[this.theme]; }

  get(paint: Paint, thin: boolean, hover: boolean): THREE.Material {
    const key = `${paint.kind}|${paint.tint ?? ''}|${thin}|${hover}`;
    let m = this.cache.get(key);
    if (!m) { m = this.make(paint, thin, hover); this.cache.set(key, m); }
    return m;
  }
  setTheme(theme: Theme) { this.theme = theme; this.cache.forEach((m) => m.dispose()); this.cache.clear(); }

  private make({ kind, tint }: Paint, thin: boolean, hover: boolean): THREE.Material {
    const c = this.colors;
    if (kind === 'ghost') return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { color: { value: new THREE.Color(c.ghost) }, low: { value: this.theme === 'dark' ? 0.035 : 0.05 }, high: { value: this.theme === 'dark' ? 0.4 : 0.42 } },
      vertexShader: 'varying vec3 vN, vV; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform vec3 color; uniform float low, high; varying vec3 vN, vV; void main() { float e = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(color, mix(low, high, e * e * e)); \n#include <colorspace_fragment>\n }',
    });
    const color = new THREE.Color(kind === 'base' ? tint ?? c.base : kind === 'miss' ? c.miss : c[kind]);
    if (hover) color.lerp(new THREE.Color(this.theme === 'dark' ? '#ffffff' : '#1c2733'), kind === 'lit' ? 0.12 : 0.3);
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0, side: THREE.DoubleSide });
    if (kind === 'lit') { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -300; /* wins where two source shapes touch */ m.emissive.set('#ff8c00'); m.emissiveIntensity = this.theme === 'dark' ? 0.22 : 0.12; }
    return thin ? thicken(m, kind === 'lit' ? 0.0032 : 0.0016) : m;
  }
}
