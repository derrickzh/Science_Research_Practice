// The front page: a live brain where one structure after another lights up and its name types itself.
import { useEffect, useMemo, useState } from 'react';
import type { Data } from '../data/atlas';
import { useStore } from '../data/store';
import type { Vec3 } from '../data/types';
import type { Look } from '../scene/stage';
import { useFiles, useStage } from '../scene/Viewer';
import { Button, go } from './bits';
import { Credits } from './credits';

const LIGHT = ['overview'], FULL = ['lobes-gyri'], HOLD = 2600, LETTER = 55;
const TOUR = ['precentral-gyrus', 'body/cerebellum', 'superior-temporal-gyrus', 'postcentral-gyrus', 'body/brainstem', 'angular-gyrus', 'inferior-frontal-gyrus', 'superior-frontal-gyrus'];
const PIECES: Record<string, { name: string; dir: Vec3 }> = { 'body/cerebellum': { name: 'Cerebellum', dir: [0.75, -0.05, -0.8] }, 'body/brainstem': { name: 'Brainstem', dir: [1, -0.12, 0.2] } };
const SIDE: Vec3 = [1, 0.14, 0.12], TURN: Record<string, Vec3> = { 'angular-gyrus': [0.85, 0.2, -0.5], 'superior-frontal-gyrus': [0.75, 0.5, 0.55] }; // seen from the side, turned only as far as the lit part needs

export function Landing({ data }: { data: Data }) {
  const { settings: { theme, setup } } = useStore(), stage = useStage((s) => s.stage), light = useFiles(LIGHT), full = useFiles(FULL), [at, setAt] = useState(0), [typed, setTyped] = useState(0);
  const stops = useMemo(() => TOUR.flatMap((id) => { const p = data.part.get(id); return PIECES[id] ? [{ ...PIECES[id]!, meshes: [id] }] : p ? [{ name: p.name, dir: TURN[id] ?? SIDE, meshes: p.meshes }] : []; }), [data]), stop = stops[at % stops.length]!, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cortex = useMemo(() => data.unit.get('lobes-gyri')!.solid, [data]), frame = useMemo(() => [...(full ? cortex : ['body/cortex.l', 'body/cortex.r']), 'body/cerebellum', 'body/brainstem'], [full, cortex]);
  useEffect(() => { if (stage) { stage.spread(0); stage.setTool('rotate'); stage.inset(0, 0); } }, [stage]);
  useEffect(() => {
    if (!stage || !light) return; const look: Look = new Map(frame.map((id) => [id, { kind: 'dim' as const }]));
    if (full) for (const id of stop.meshes) look.set(id, { kind: 'lit' }); stage.paint(look);
  }, [stage, light, full, frame, stop, theme]);
  useEffect(() => { if (stage && light) stage.fit(frame, stop.dir, at > 0, 0.9); }, [stage, light, frame, stop, at]);
  useEffect(() => { if (!full) return; if (still) setTyped(stop.name.length); else if (typed < stop.name.length) { const t = setTimeout(() => setTyped(typed + 1), typed ? LETTER : 700); return () => clearTimeout(t); } const t = setTimeout(() => { setTyped(0); setAt((n) => n + 1); }, still ? HOLD * 2 : HOLD); return () => clearTimeout(t); }, [full, typed, stop, still]);
  return (
    <>
      <section className="welcome" aria-labelledby="welcome-title">
        <h1 id="welcome-title">NeuroAtlas</h1>
        <p>A structure lights up. You name it. Learn the human nervous system that way, a few minutes a day.</p>
        <Button kind="main" autoFocus onClick={() => go(setup ? '/' : '/setup')}>Start</Button>
        <Credits />
      </section>
      <div className="over typed" aria-hidden="true">{full && <p>{stop.name.slice(0, typed)}<i /></p>}</div>
    </>
  );
}
