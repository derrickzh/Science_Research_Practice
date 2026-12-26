import { useEffect, useMemo } from 'react';
import { LEVELS, MODES, type Unit } from '../data/types';
import { partsOf, type Data } from '../data/atlas';
import { useStore } from '../data/store';
import { passedIn } from '../logic/rounds';
import { DEFAULT_LAYERS, exploreLook } from '../scene/looks';
import { useFiles, useStage } from '../scene/Viewer';
import { Button, go, TopControls, Wordmark } from './bits';

const SHELL_FILE = ['shell'];
const HOME_VIEW = { dir: [0.8, 0.32, 0.6], target: [0, 162.3, -0.4], radius: 5.6, zoom: 0.95 } as const;

export function UnitScreen({ data, unit }: { data: Data; unit: Unit }) {
  const { settings, stats, set } = useStore(), stage = useStage((s) => s.stage), { theme, level } = settings;
  useFiles(unit.files); useFiles(SHELL_FILE);
  const all = useMemo(() => partsOf(data, unit), [data, unit]), pool = all.filter((p) => p.level <= level);
  useEffect(() => {
    if (!stage) return;
    stage.spread(0); stage.setTool('rotate');
    stage.paint(exploreLook(data.atlas, { layers: DEFAULT_LAYERS, selected: null, focused: false, hidden: new Set(), isolated: null, byGroup: false }, theme));
  }, [stage, data, theme]);
  useEffect(() => { stage?.view({ ...HOME_VIEW, dir: [...HOME_VIEW.dir], target: [...HOME_VIEW.target], radius: 7.2 }); }, [stage]);
  const done = MODES.map((m) => passedIn(pool, stats, m.id)), next = MODES.findIndex((_, i) => done[i]! < pool.length);
  return (
    <>
      <header className="top"><Wordmark /><TopControls /></header>
      <section className="side unit" aria-labelledby="unit-title">
        <h1 id="unit-title">{unit.title}</h1>
        <fieldset className="levels">
          <legend>Level</legend>
          {LEVELS.map((l) => (
            <label key={l.id} className={l.id === level ? 'on' : ''}>
              <input type="radio" name="level" checked={l.id === level} onChange={() => set({ level: l.id })} />
              <b>{l.name}</b><span>{all.filter((p) => p.level <= l.id).length} parts</span>
            </label>
          ))}
        </fieldset>
        <ol className="steps">
          {MODES.map((m, i) => (
            <li key={m.id}>
              <h2>{m.name}</h2>
              <p>{m.line}</p>
              <div className="bar" role="progressbar" aria-label={`${m.name} progress`} aria-valuemin={0} aria-valuemax={pool.length} aria-valuenow={done[i]}><i style={{ width: `${(100 * done[i]!) / pool.length}%` }} /></div>
              <span className="count">{done[i] === pool.length ? 'All done' : `${done[i]} of ${pool.length}`}</span>
              <Button kind={i === next ? 'main' : 'plain'} onClick={() => go(`/practice/${m.id}`)} aria-label={`${done[i] === 0 ? 'Start' : done[i] === pool.length ? 'Repeat' : 'Continue'} ${m.name}`}>{done[i] === 0 ? 'Start' : done[i] === pool.length ? 'Repeat' : 'Continue'}</Button>
            </li>
          ))}
        </ol>
        <Button className="wide" onClick={() => go('/explore')}>Explore the model</Button>
      </section>
    </>
  );
}
