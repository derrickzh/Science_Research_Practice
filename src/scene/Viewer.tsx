// The one 3D canvas. It stays mounted while screens change around it, and draws only when something changes.
import { useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { create } from 'zustand';
import type { MeshInfo } from '../data/types';
import { useStore } from '../data/store';
import { Button } from '../ui/bits';
import { findLook, findView, frameOf, mainView, practiceLook } from './looks';
import { Stage } from './stage';

export const useStage = create<{ stage: Stage | null; failed: string | null }>(() => ({ stage: null, failed: null }));

function Rig({ meshes }: { meshes: Record<string, MeshInfo> }) {
  const { gl, scene, camera, invalidate, size } = useThree(), stage = useStage((s) => s.stage), theme = useStore((s) => s.settings.theme);
  useEffect(() => {
    const s = new Stage(gl, scene, camera as THREE.PerspectiveCamera, meshes, useStore.getState().settings.theme, invalidate);
    const calm = matchMedia('(prefers-reduced-motion: reduce)'), set = () => { s.reducedMotion = calm.matches; }; set(); calm.addEventListener('change', set);
    useStage.setState({ stage: s });
    if (import.meta.env.MODE !== 'production') Object.assign(window, { lab: { stage: s, mainView, practiceLook, findLook, findView, frameOf } }); // for the automated checks only
    return () => { calm.removeEventListener('change', set); s.dispose(); useStage.setState({ stage: null }); };
  }, [gl, scene, camera, invalidate, meshes]);
  useEffect(() => { stage?.setTheme(theme); }, [stage, theme]);
  useEffect(() => { stage?.refit(); }, [stage, size.width, size.height]);
  useFrame((_, delta) => stage?.tick(delta));
  return null;
}

export function Viewer({ meshes, children, label }: { meshes: Record<string, MeshInfo>; children?: React.ReactNode; label: string }) {
  return (
    <div className="view">
      <Canvas frameloop="demand" dpr={[1, 2]} gl={{ antialias: true, powerPreference: 'high-performance' }} role="img" aria-label={label}
        fallback={<p className="empty">This browser can’t show 3D graphics (WebGL is off).</p>}>
        <Rig meshes={meshes} />
      </Canvas>
      {children}
      <Zoom />
    </div>
  );
}

/** Zoom without a wheel or two fingers. The buttons never take the cursor out of the answer box. */
function Zoom() {
  const stage = useStage((s) => s.stage), stay = (e: React.MouseEvent) => e.preventDefault();
  return (
    <span className="zoom" role="group" aria-label="Zoom" onMouseDown={stay}>
      <Button kind="quiet" icon="plus" aria-label="Zoom in" title="Zoom in" onClick={() => stage?.zoomBy(0.75)} />
      <Button kind="quiet" icon="minus" aria-label="Zoom out" title="Zoom out" onClick={() => stage?.zoomBy(1 / 0.75)} />
      <Button kind="quiet" icon="center" aria-label="Center the model" title="Center the model" onClick={() => stage?.recenter()} />
    </span>
  );
}

/** Load the files a screen needs. Returns true when they are all in. */
export function useFiles(files: string[]) {
  const stage = useStage((s) => s.stage), ready = useReadyFiles((s) => s.ready), key = files.join();
  useEffect(() => {
    if (!stage) return; let on = true;
    for (const f of key.split(',').filter(Boolean)) stage.load(f).then(() => on && useReadyFiles.setState((s) => ({ ready: new Set(s.ready).add(f) })), (e) => { console.warn(e); useStage.setState({ failed: `The 3D file “${f}” could not be loaded.` }); });
    return () => { on = false; };
  }, [stage, key]);
  return !!stage && files.every((f) => ready.has(f));
}
const useReadyFiles = create<{ ready: Set<string> }>(() => ({ ready: new Set() }));
