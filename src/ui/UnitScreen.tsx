import { useEffect } from 'react';
import { LEVELS, MODES, type Unit } from '../data/types';
import { partsOf, poolFor, type Data } from '../data/atlas';
import { useStore } from '../data/store';
import { passedIn } from '../logic/rounds';
import { DEFAULT_LAYERS, exploreLook, HOME_VIEW } from '../scene/looks';
import { useFiles, useStage } from '../scene/Viewer';
import { Button, go, TopControls, Wordmark } from './bits';

const SHELL_FILE = ['shell'];

export function UnitScreen({ data, unit }: { data: Data; unit: Unit }) {
  const { settings, stats, set } = useStore(), stage = useStage((s) => s.stage), { theme, level } = settings;
  useFiles(unit.files); useFiles(SHELL_FILE);
  const all = partsOf(data, unit);
  useEffect(() => {
    if (!stage) return;
    stage.spread(0); stage.setTool('rotate');
    stage.paint(exploreLook(data.atlas, { layers: DEFAULT_LAYERS, selected: null, focused: false, hidden: new Set(), isolated: null, byGroup: false }, theme));
  }, [stage, data, theme]);
  useEffect(() => { stage?.view(HOME_VIEW); }, [stage]);
  const steps = MODES.map((m) => { const pool = poolFor(data, unit, level, m.id), done = passedIn(pool, stats, m.id), total = pool.length; return { ...m, done, total, verb: done === 0 ? 'Start' : done === total ? 'Repeat' : 'Continue' }; }), next = steps.find((m) => m.done < m.total);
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
          {steps.map((m) => (
            <li key={m.id}>
              <h2>{m.name}<span className="count">{m.done === m.total ? 'All done' : `${m.done} of ${m.total}`}</span></h2>
              <p>{m.line}</p>
              <div className="bar" role="progressbar" aria-label={`${m.name} progress`} aria-valuemin={0} aria-valuemax={m.total} aria-valuenow={m.done}><i style={{ width: `${(100 * m.done) / m.total}%` }} /></div>
              <Button kind={m.id === next?.id ? 'main' : 'plain'} onClick={() => go(`/practice/${m.id}`)} aria-label={`${m.verb} ${m.name}`}>{m.verb}</Button>
            </li>
          ))}
        </ol>
        <Button className="wide" onClick={() => go('/explore')}>Explore the model</Button>
      </section>
    </>
  );
}
