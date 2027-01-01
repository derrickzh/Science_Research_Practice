import { useCallback, useEffect, useState } from 'react';
import { MODES, type Unit } from '../data/types';
import { partsOf, poolFor, type Data } from '../data/atlas';
import { useStore } from '../data/store';
import { passedIn } from '../logic/rounds';
import { exploreLook, homeDir, homeMeshes, layersFor, partOfMesh } from '../scene/looks';
import { useFiles, useStage } from '../scene/Viewer';
import { Button, go, Levels, TopControls, Wordmark } from './bits';
import { awayFrom, Hint, Pin, Pointer, thingOf } from './inspect';

const SHELL_FILE = ['shell'];

export function UnitScreen({ data, unit }: { data: Data; unit: Unit }) {
  const { settings, stats } = useStore(), stage = useStage((s) => s.stage), { theme, level } = settings;
  const loaded = useFiles(unit.files); useFiles(SHELL_FILE);
  const all = partsOf(data, unit), [pin, setPin] = useState<{ id: string; side: 'left' | 'right' } | null>(null), pinned = (pin && data.part.get(pin.id)) ?? null, close = useCallback(() => setPin(null), []);
  useEffect(() => close, [unit, close]);
  useEffect(() => { stage?.spread(0); stage?.setTool('rotate'); }, [stage]);
  useEffect(() => {
    if (!stage) return;
    stage.paint(exploreLook(data.atlas, unit, { layers: layersFor(unit), selected: pinned, focused: false, hidden: new Set(), isolated: null, byGroup: false }, theme));
  }, [stage, data, unit, theme, pinned]);
  useEffect(() => { if (stage && loaded) stage.fit(homeMeshes(data.atlas, unit), homeDir(unit)); }, [stage, loaded, data, unit]);
  const steps = MODES.map((m) => { const pool = poolFor(data, unit, level, m.id), done = passedIn(pool, stats, m.id), total = pool.length; return { ...m, done, total, verb: done === 0 ? 'Start' : done === total ? 'Repeat' : 'Continue' }; }).filter((m) => m.total > 0), next = steps.find((m) => m.done < m.total);
  return (
    <>
      <header className="top"><Wordmark /><nav className="crumbs" aria-label="Where this is"><a href="#/">Today</a><a className="stay" href="#/units">All units</a><b aria-current="page">{unit.title}</b></nav><TopControls /></header>
      <section className="side unit" aria-labelledby="unit-title">
        <h1 id="unit-title">{unit.title}</h1>
        <Levels count={(l) => `${all.filter((p) => p.level <= l).length} parts`} />
        <ol className="steps">
          {steps.map((m) => (
            <li key={m.id}>
              <h2>{m.name}<span className="count">{m.done === m.total ? 'All done' : `${m.done} of ${m.total}`}</span></h2>
              <p>{m.line}</p>
              <div className="bar" role="progressbar" aria-label={`${m.name} progress`} aria-valuemin={0} aria-valuemax={m.total} aria-valuenow={m.done}><i style={{ width: `${(100 * m.done) / m.total}%` }} /></div>
              <Button kind={m.id === next?.id ? 'main' : 'plain'} onClick={() => go(`/practice/${unit.id}/${m.id}`)} aria-label={`${m.verb} ${m.name}`}>{m.verb}</Button>
            </li>
          ))}
        </ol>
        <Button className="wide" onClick={() => go(`/explore/${unit.id}`)}>Explore the model</Button>
      </section>
      <div className="over">{!pin && <Hint />}</div>
      {pin && pinned && <Pin thing={thingOf(pinned)} side={pin.side} close={close}><Button kind="main" onClick={() => go(`/explore/${unit.id}/${pinned.id}`)}>See the full card</Button></Pin>}
      <Pointer at={(mesh) => { const p = partOfMesh(data.atlas, mesh); return p && thingOf(p); }} pinned={pin?.id ?? null} tap={(id, e) => setPin(id ? { id, side: awayFrom(e) } : null)} />
    </>
  );
}
