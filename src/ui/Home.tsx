// All units beside a light model of the whole nervous system.
import { useEffect, useState } from 'react';
import { partsOf, poolFor, type Data } from '../data/atlas';
import { useStore } from '../data/store';
import { MODES, type Part, type Unit } from '../data/types';
import { passedIn } from '../logic/rounds';
import { BODY, bodyLook } from '../scene/looks';
import { useFiles, useStage } from '../scene/Viewer';
import { go, InstallBar, Levels, TopControls, Wordmark } from './bits';
import { Found, SearchBox, useSearch } from './search';

const BODY_FILE = ['overview'], FRAME = BODY.map((b) => b.mesh);

export function Home({ data }: { data: Data }) {
  const { settings: { theme, level }, stats } = useStore(), stage = useStage((s) => s.stage), loaded = useFiles(BODY_FILE), search = useSearch(data), [on, setOn] = useState<string | null>(null);
  const shown = BODY.some((b) => b.unit === on) ? on : null;
  useEffect(() => { if (stage) { stage.spread(0); stage.setTool('rotate'); stage.inset(0, 0); } return () => stage?.setHover([]); }, [stage]);
  useEffect(() => { stage?.paint(bodyLook(theme, shown)); }, [stage, theme, shown]);
  useEffect(() => { if (stage && loaded) stage.fit(FRAME, [0.45, 0.1, 1], true, 0.94); }, [stage, loaded]);
  useEffect(() => {
    if (!stage || !loaded) return; const el = document.querySelector<HTMLCanvasElement>('.view canvas')!; let down: [number, number] | null = null;
    const at = (e: MouseEvent) => BODY.find((b) => b.mesh === stage.pick(e.clientX, e.clientY))?.unit ?? null;
    const press = (e: PointerEvent) => { down = [e.clientX, e.clientY]; };
    const lift = (e: PointerEvent) => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const u = at(e); if (e.pointerType === 'touch' && u !== on) setOn(u); else if (u) go(`/unit/${u}`); };
    const move = (e: PointerEvent) => { if (e.buttons || e.pointerType === 'touch') return; const u = at(e); setOn(u); el.style.cursor = u ? 'pointer' : ''; };
    const leave = () => setOn(null);
    el.addEventListener('pointerdown', press); el.addEventListener('pointerup', lift); el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave);
    return () => { el.style.cursor = ''; el.removeEventListener('pointerdown', press); el.removeEventListener('pointerup', lift); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [stage, loaded, on]);
  const row = (u: Unit) => {
    const pool = poolFor(data, u, level, 'recall'), learned = passedIn(pool, stats, 'recall'), steps = MODES.map((m) => ({ m, all: poolFor(data, u, level, m.id) })).filter((s) => s.all.length), done = steps.reduce((n, s) => n + passedIn(s.all, stats, s.m.id), 0), total = steps.reduce((n, s) => n + s.all.length, 0);
    return (
      <li key={u.id}>
        <a href={`#/unit/${u.id}`} className={u.id === on ? 'on' : ''} onPointerEnter={() => setOn(u.id)} onPointerLeave={() => setOn(null)} onFocus={() => setOn(u.id)} onBlur={() => setOn(null)}>
          <b>{u.title}</b><span>{learned ? `${learned} of ${pool.length} learned` : `${pool.length} parts`}</span>
          <i className="bar" role="progressbar" aria-label={`${u.title}: work done`} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}><i style={{ width: `${(100 * done) / total}%` }} /></i>
        </a>
      </li>
    );
  };
  const visit = (p: Part) => go(`/explore/${p.unit}/${p.id}`), name = shown && data.unit.get(shown)!.title;
  return (
    <>
      <header className="top"><Wordmark /><TopControls /></header>
      <section className="side unit home" aria-labelledby="home-title">
        <h1 id="home-title" className="sr">Units</h1>
        <SearchBox search={search} pick={visit} />
        {search.active ? <div className="tree-list"><Found search={search} data={data} pick={visit} /></div> : <>
          <InstallBar />
          <Levels count={(l) => `${data.atlas.parts.filter((p) => p.level <= l).length} parts`} />
          <ol className="units">{data.atlas.units.filter((u) => partsOf(data, u).length).map(row)}</ol>
        </>}
      </section>
      <div className="over"><p className={`facing ${name ? '' : 'idle'}`}>{name ?? 'Choose a unit, here or in the list'}</p></div>
    </>
  );
}
