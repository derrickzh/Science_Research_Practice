// A small brain that fills in as I master its parts: once from outside, once seen through.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Data } from '../data/atlas';
import { useStore } from '../data/store';
import type { Part } from '../data/types';
import { learned, mastered, type Passes } from '../logic/mastery';
import { MASTERY_TINT } from '../scene/materials';
import { SHELL, type Look, type View } from '../scene/stage';
import { useFiles, useStage } from '../scene/Viewer';

const OUTSIDE = [{ unit: 'lobes-gyri', body: ['body/cortex.l', 'body/cortex.r'] }, { unit: 'cerebellum', body: ['body/cerebellum'] }, { unit: 'brainstem', body: ['body/brainstem'] }], INSIDE = 'deep-limbic', AT: [number, number, number] = [0, 161.6, -1.2];
const VIEWS: Record<'outside' | 'inside', View> = { outside: { dir: [1, 0.12, 0.25], target: AT, radius: 9.6, zoom: 1 }, inside: { dir: [1, 0.2, 0.45], target: [0, 162.6, -0.6], radius: 8, zoom: 1 } };

export function BrainFill({ data, passes, parts }: { data: Data; passes: Passes; parts: readonly Part[] }) {
  const [calm, setCalm] = useState(false), stage = useStage((s) => s.stage), theme = useStore((s) => s.settings.theme), out = useRef<HTMLCanvasElement>(null), into = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const t = setTimeout(() => setCalm(true), 900); return () => clearTimeout(t); }, []); // the screen itself comes first
  const begun = useMemo(() => new Set(data.atlas.parts.filter((p) => learned(passes, p.id)).map((p) => p.unit)), [data, passes]);
  const files = useMemo(() => (calm ? [...OUTSIDE.map((o) => o.unit).filter((u) => begun.has(u)), INSIDE, 'shell'] : ['overview']), [calm, begun]), loaded = useFiles(files), base = useFiles(BODY_FILE); // detail is fetched only where there is something to show
  useEffect(() => {
    if (!stage || !base || !calm || !loaded) return;
    const tints = new Map<string, string | undefined>(), { mastered: full, learned: half } = MASTERY_TINT[theme]; // each piece shows the smallest part of my level that it belongs to: a gyrus, or else its lobe
    for (const p of [...parts].sort((a, b) => b.meshes.length - a.meshes.length)) { const tint = mastered(passes, p.id) ? full : learned(passes, p.id) ? half : undefined; for (const m of p.meshes) tints.set(m, tint); }
    const plain = (ids: string[], look: Look) => ids.forEach((id) => look.set(id, { kind: 'base', tint: tints.get(id) })), outside: Look = new Map(), inside: Look = new Map(SHELL.map((id) => [id, { kind: 'ghost' as const }]));
    for (const o of OUTSIDE) plain(begun.has(o.unit) ? data.unit.get(o.unit)!.solid.filter((id) => data.atlas.meshes[id]?.unit === o.unit) : o.body, outside);
    plain(data.unit.get(INSIDE)!.solid.filter((id) => data.atlas.meshes[id]?.unit === INSIDE && !/white-matter/i.test(id)), inside);
    const t = setTimeout(() => { for (const [ref, look, view] of [[out, outside, VIEWS.outside], [into, inside, VIEWS.inside]] as const) { const c = ref.current; c?.getContext('2d')?.putImageData(stage.snapshot(look, view, c.width, c.height), 0, 0); } }, 60);
    return () => clearTimeout(t);
  }, [stage, base, calm, loaded, theme, data, passes, parts, begun]);
  const full = parts.filter((p) => mastered(passes, p.id)).length, half = parts.filter((p) => learned(passes, p.id)).length - full;
  return (
    <section className="fill" aria-labelledby="fill-title">
      <h2 id="fill-title">Your brain so far</h2>
      <div><canvas ref={out} width={400} height={300} role="img" aria-label="The brain from outside" /><canvas ref={into} width={400} height={300} role="img" aria-label="The deep brain, seen through the cortex" /></div>
      <p className="aside"><i className="dot full" />{full} mastered<i className="dot half" />{half} learned<i className="dot" />{parts.length - full - half} to go</p>
    </section>
  );
}
const BODY_FILE = ['overview'];
