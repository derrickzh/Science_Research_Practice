// All units beside a light model of the whole nervous system.
import { useCallback, useEffect, useState } from 'react';
import body from '../../content/body.json';
import { partsOf, poolFor, type Data } from '../data/atlas';
import { useStore } from '../data/store';
import { MODES, type Part, type Unit } from '../data/types';
import { passedIn } from '../logic/rounds';
import { BODY, bodyLook } from '../scene/looks';
import { useFiles, useStage } from '../scene/Viewer';
import { Button, go, InstallBar, Levels, TopControls, Wordmark } from './bits';
import { Credits } from './credits';
import { awayFrom, Hint, Pin, Pointer, type Thing } from './inspect';
import { Found, SearchBox, useSearch } from './search';

const BODY_FILE = ['overview'], FRAME = BODY.map((b) => b.mesh);
/** The big pieces of the body model, each with its unit, and what it does (content/body.json). */
const PIECES: Thing[] = Object.entries(body).map(([id, { name, does }]) => ({ id, name, does, meshes: BODY.filter((b) => b.unit === id).map((b) => b.mesh) })), pieceOf = (mesh: string) => PIECES.find((t) => t.meshes.includes(mesh)) ?? null;

export function Home({ data }: { data: Data }) {
  const { settings: { theme, level }, stats } = useStore(), stage = useStage((s) => s.stage), loaded = useFiles(BODY_FILE), search = useSearch(data), [row, setRow] = useState<string | null>(null), [over, setOver] = useState<string | null>(null), [pin, setPin] = useState<{ id: string; side: 'left' | 'right' } | null>(null), on = row ?? pin?.id ?? over;
  const shown = BODY.some((b) => b.unit === on) ? on : null;
  useEffect(() => { if (stage) { stage.spread(0); stage.setTool('rotate'); stage.inset(0, 0); } }, [stage]);
  useEffect(() => { stage?.paint(bodyLook(theme, shown)); }, [stage, theme, shown]);
  useEffect(() => { if (stage && loaded) stage.fit(FRAME, [0.45, 0.1, 1], true, 0.94); }, [stage, loaded]);
  const close = useCallback(() => setPin(null), []), pinned = pin && PIECES.find((t) => t.id === pin.id)!;
  const line = (u: Unit) => {
    const pool = poolFor(data, u, level, 'recall'), learned = passedIn(pool, stats, 'recall'), steps = MODES.map((m) => ({ m, all: poolFor(data, u, level, m.id) })).filter((s) => s.all.length), done = steps.reduce((n, s) => n + passedIn(s.all, stats, s.m.id), 0), total = steps.reduce((n, s) => n + s.all.length, 0);
    return (
      <li key={u.id}>
        <a href={`#/unit/${u.id}`} className={u.id === on ? 'on' : ''} onPointerEnter={() => setRow(u.id)} onPointerLeave={() => setRow(null)} onFocus={() => setRow(u.id)} onBlur={() => setRow(null)}>
          <b>{u.title}</b><span>{learned ? `${learned} of ${pool.length} learned` : `${pool.length} parts`}</span>
          <i className="bar" role="progressbar" aria-label={`${u.title}: work done`} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}><i style={{ width: `${(100 * done) / total}%` }} /></i>
        </a>
      </li>
    );
  };
  const visit = (p: Part) => go(`/explore/${p.unit}/${p.id}`);
  return (
    <>
      <header className="top"><Wordmark /><TopControls /></header>
      <section className="side unit home" aria-labelledby="home-title">
        <h1 id="home-title" className="sr">Units</h1>
        <SearchBox search={search} pick={visit} />
        {search.active ? <div className="tree-list"><Found search={search} data={data} pick={visit} /></div> : <>
          <InstallBar />
          <Levels count={(l) => `${data.atlas.parts.filter((p) => p.level <= l).length} parts`} />
          <ol className="units">{data.atlas.units.filter((u) => partsOf(data, u).length).map(line)}</ol>
          <Credits />
        </>}
      </section>
      <div className="over">{!pin && <Hint />}</div>
      {pin && pinned && <Pin thing={pinned} side={pin.side} close={close}><Button kind="main" onClick={() => go(`/unit/${pin.id}`)}>Open the unit</Button></Pin>}
      <Pointer at={pieceOf} pinned={pin?.id ?? null} over={setOver} tap={(id, e) => setPin(id ? { id, side: awayFrom(e) } : null)} />
    </>
  );
}
