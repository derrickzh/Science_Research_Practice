import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { alsoKnown, CARDS, partsOf, placeIn, type Data } from '../data/atlas';
import { useStore } from '../data/store';
import { LEVELS, MODES, type LayerId, type Part, type Unit } from '../data/types';
import { exploreLook, filesFor, homeDir, homeMeshes, LAYERS, layersFor, legend, partOfMesh, type Layers, type Strength } from '../scene/looks';
import { partView } from '../scene/stage';
import { useFiles, useStage } from '../scene/Viewer';
import { Button, Facing, go, Icon, TopControls, Wordmark } from './bits';
import { Found, SearchBox, useSearch } from './search';

export function Explore({ data, unit, partId }: { data: Data; unit: Unit; partId: string | null }) {
  const stage = useStage((s) => s.stage), { theme } = useStore((s) => s.settings);
  const [layers, setLayers] = useState<Layers>(() => layersFor(unit)), [hidden, setHidden] = useState<Set<string>>(new Set()), [isolated, setIsolated] = useState<Part | null>(null);
  const [focused, setFocused] = useState(!!partId), [byGroup, setByGroup] = useState(false), [labels, setLabels] = useState(false), [apart, setApart] = useState(0), [panning, setPanning] = useState(false);
  const [open, setOpen] = useState<'' | 'layers' | 'tree'>('');
  const loaded = useFiles(useMemo(() => filesFor(layers, unit), [layers, unit]));
  const own = useFiles(unit.files), here = useCallback((p?: string) => `/explore/${unit.id}${p ? `/${p}` : ''}`, [unit]), selected = (partId && data.part.get(partId)) || null;
  const clicked = useRef<string | null>(null); // selected by clicking the model, so the camera stays put
  const aim = useRef<{ part: Part | null; x: number; t: number }>({ part: null, x: 0, t: 0 }); // what the last single click hit, and where

  const look = useMemo(() => exploreLook(data.atlas, unit, { layers, selected, focused, hidden, isolated, byGroup }, theme), [data, unit, layers, selected, focused, hidden, isolated, byGroup, theme]);
  useEffect(() => { stage?.paint(look); }, [stage, look]);
  useEffect(() => { stage?.spread(apart); }, [stage, apart]);
  useEffect(() => { stage?.setTool(panning ? 'pan' : 'rotate'); }, [stage, panning]);
  // Any other way of getting to a part (tree, search, link, back button) goes and looks at it.
  useEffect(() => {
    if (!stage || partId === clicked.current) return; clicked.current = null;
    if (selected) { setFocused(true); setIsolated(null); setHidden((h) => new Set([...h].filter((m) => !selected.meshes.includes(m)))); stage.view(partView(selected.camera, 0.42)); }
  }, [stage, partId, selected]);
  const whole = useCallback(() => stage?.fit(homeMeshes(data.atlas, unit), homeDir(unit), true, 0.84), [stage, data, unit]);
  useEffect(() => { if (own && !selected) whole(); }, [own, whole]); // eslint-disable-line react-hooks/exhaustive-deps
  // Turning on a layer that reaches far beyond the unit steps back to take it in.
  const [wide, setWide] = useState<LayerId | null>(null);
  useEffect(() => { if (wide && loaded && stage) { setWide(null); stage.fit([...look].filter(([id]) => !id.startsWith('shell')).map(([id]) => id), homeDir(unit)); } }, [wide, loaded, stage, look, unit]);
  useEffect(() => {
    if (!stage) return; const card = document.querySelector<HTMLElement>('.card'), view = document.querySelector<HTMLElement>('.view')!, small = !!card && card.offsetWidth > view.clientWidth * 0.7;
    // A click must not move the picture under the pointer, unless what was clicked is now behind the card.
    if (card && !small && selected && clicked.current === selected.id && aim.current.x < card.getBoundingClientRect().left) return;
    const fit = () => stage.inset(card && !small ? card.offsetWidth + 12 : 0, card && small ? card.offsetHeight + 60 : 60); fit();
    const o = new ResizeObserver(fit); o.observe(view); return () => o.disconnect();
  }, [stage, selected]);
  useEffect(() => () => stage?.inset(0, 0), [stage]);

  const visit = useCallback((p: Part) => { setOpen(''); clicked.current = null; if (p.id === partId && p.unit === unit.id) { setFocused(true); stage?.view(partView(p.camera, 0.42)); } else go(`/explore/${p.unit}/${p.id}`); }, [stage, partId, unit]);
  const reset = useCallback(() => { setHidden(new Set()); setIsolated(null); setFocused(false); setApart(0); setPanning(false); go(here()); whole(); }, [whole, here]);
  const hide = useCallback(() => { if (selected) { setHidden((h) => new Set([...h, ...selected.meshes])); setIsolated(null); go(here()); } }, [selected, here]);
  const isolate = useCallback(() => { if (isolated) setIsolated(null); else if (selected) { setIsolated(selected); stage?.view(partView(selected.camera, 0.42)); } }, [selected, isolated, stage]);
  const setLayer = (id: LayerId, v: Strength) => { setLayers({ ...layers, [id]: v }); if (id !== unit.layer && v !== 'off' && (id === 'nerves' || id === 'cord')) setWide(id); };

  useEffect(() => {
    if (!stage) return; const el = document.querySelector<HTMLCanvasElement>('.view canvas')!; let down: [number, number] | null = null;
    const at = (e: MouseEvent) => { const id = stage.pick(e.clientX, e.clientY); return id ? partOfMesh(data.atlas, id) : null; };
    const press = (e: PointerEvent) => { down = [e.clientX, e.clientY]; };
    const lift = (e: PointerEvent) => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; down = null; const p = at(e); if (e.timeStamp - aim.current.t < 500 && Math.abs(e.clientX - aim.current.x) < 8) return; aim.current = { part: p, x: e.clientX, t: e.timeStamp }; if (p?.id === selected?.id) return; clicked.current = p?.id ?? null; setFocused(false); go(here(p?.id)); };
    const twice = () => { if (aim.current.part) visit(aim.current.part); };
    const move = (e: PointerEvent) => { if (e.buttons || e.pointerType === 'touch') return; const p = at(e); stage.setHover(p?.meshes ?? []); el.style.cursor = p ? 'pointer' : ''; el.title = p?.name ?? ''; };
    const leave = () => stage.setHover([]);
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement && e.target.type !== 'range') return; if (e.metaKey || e.ctrlKey || e.altKey) return;
      const inTree = (e.target as Element).closest?.('.tree'), onSlider = e.target instanceof HTMLInputElement, turn = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.2], ArrowDown: [0, 0.2] }[e.key] as [number, number] | undefined;
      if (turn && !inTree && !onSlider) { e.preventDefault(); return stage.turn(...turn); }
      const act: Record<string, () => void> = { r: reset, h: hide, i: isolate, l: () => setLabels((v) => !v), g: () => setByGroup((v) => !v), p: () => setPanning((v) => !v), '+': () => stage.zoomBy(0.8), '=': () => stage.zoomBy(0.8), '-': () => stage.zoomBy(1.25), Escape: () => (selected || isolated ? (setIsolated(null), setFocused(false), go(here())) : go(`/unit/${unit.id}`)) };
      const f = act[e.key]; if (f) { e.preventDefault(); f(); }
    };
    el.addEventListener('pointerdown', press); el.addEventListener('pointerup', lift); el.addEventListener('dblclick', twice); el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave); addEventListener('keydown', key);
    return () => { el.style.cursor = ''; el.title = ''; el.removeEventListener('pointerdown', press); el.removeEventListener('pointerup', lift); el.removeEventListener('dblclick', twice); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); removeEventListener('keydown', key); };
  }, [stage, data, unit, here, selected, isolated, visit, reset, hide, isolate]);

  const changed = hidden.size > 0 || !!isolated;
  return (
    <>
      <header className="top"><Wordmark />
        <nav className="crumbs" aria-label="Where this is"><a href="#/">All units</a><a className="stay" href={`#/unit/${unit.id}`}>{unit.title}</a>{selected && placeIn(data, selected).map((n) => <span key={n}>{n}</span>)}{selected && <b aria-current="page">{selected.name}</b>}</nav>
        <TopControls /></header>
      <Tree unit={unit} data={data} selected={selected} visit={visit} open={open === 'tree'} />
      <div className="over">
        <Facing />
        {byGroup && <ul className="legend">{legend(data.atlas, unit, theme).map((g) => <li key={g.name}><i style={{ background: g.color }} />{g.name}</li>)}</ul>}
        {!loaded && <p className="busy" role="status">Loading layers…</p>}
      </div>
      {labels && <Labels parts={isolated ? [isolated] : data.atlas.parts} look={look} data={data} selected={selected} apart={apart} />}
      {selected && <PartCard part={selected} close={() => { setFocused(false); go(here()); }} open={visit} data={data} inUnit={selected.unit === unit.id} />}
      {open === 'layers' && (
        <div className="layers" role="group" aria-label="Layers">
          {LAYERS.map((l) => (
            <div key={l.id} className="layer" role="radiogroup" aria-label={l.name}><span>{l.name}</span>
              {(['off', 'faint', 'solid'] as Strength[]).map((v) => <label key={v} className={layers[l.id] === v ? 'on' : ''}><input type="radio" name={`layer-${l.id}`} checked={layers[l.id] === v} onChange={() => setLayer(l.id, v)} />{v[0]!.toUpperCase() + v.slice(1)}</label>)}
            </div>
          ))}
        </div>
      )}
      <div className="tools" role="toolbar" aria-label="Model tools">
        <Button kind="quiet" icon="list" className="only-small" aria-expanded={open === 'tree'} onClick={() => setOpen(open === 'tree' ? '' : 'tree')}>Parts</Button>
        <Button kind="quiet" icon="layers" aria-expanded={open === 'layers'} onClick={() => setOpen(open === 'layers' ? '' : 'layers')}>Layers</Button>
        <Button kind="quiet" icon="reset" title="Reset the view (R)" onClick={reset}>Reset</Button>
        <Button kind="quiet" icon="pan" title="Drag moves the model instead of turning it (P)" aria-pressed={panning} onClick={() => setPanning(!panning)}>Pan</Button>
        <label className="apart"><span>Pull apart</span><input type="range" aria-label="Pull apart" min={0} max={1} step={0.01} value={apart} onChange={(e) => setApart(+e.target.value)} /></label>
        <Button kind="quiet" icon="hide" title="Hide the selected structure (H)" disabled={!selected} onClick={hide}>Hide</Button>
        <Button kind="quiet" icon="isolate" title="Show only the selected structure (I)" aria-pressed={!!isolated} disabled={!selected && !isolated} onClick={isolate}>Isolate</Button>
        {changed && <Button kind="quiet" icon="all" onClick={() => { setHidden(new Set()); setIsolated(null); }}>Show all</Button>}
        <Button kind="quiet" icon="label" title="Labels (L)" aria-pressed={labels} onClick={() => setLabels(!labels)}>Labels</Button>
        <Button kind="quiet" icon="group" title="Color by group (G)" aria-pressed={byGroup} onClick={() => setByGroup(!byGroup)}>Groups</Button>
      </div>
    </>
  );
}

// ---------- tree ----------
interface Node { name: string; part?: Part; kids: Node[] }
function grow(data: Data, parts: Part[]): Node[] {
  const root: Node = { name: '', kids: [] };
  const child = (n: Node, name: string) => { let k = n.kids.find((q) => q.name === name); if (!k) { k = { name, kids: [] }; n.kids.push(k); } return k; };
  for (const p of parts) child(placeIn(data, p).reduce(child, root), p.name).part = p;
  return root.kids;
}
/** Every unit, with the parts of the open one, or the results of a search through all of them. */
function Tree({ unit, data, selected, visit, open }: { unit: Unit; data: Data; selected: Part | null; visit: (p: Part) => void; open: boolean }) {
  const list = useRef<HTMLDivElement>(null), stats = useStore((s) => s.stats), search = useSearch(data, unit), [shown, setShown] = useState<Set<string>>(() => new Set([unit.id]));
  const trees = useMemo(() => new Map([...shown].map((id) => [id, grow(data, partsOf(data, { id }))])), [data, shown]);
  useEffect(() => { list.current?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' }); }, [selected]);
  const walk = (e: React.KeyboardEvent) => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault();
    const all = [...list.current!.querySelectorAll<HTMLElement>('button')], i = all.indexOf(document.activeElement as HTMLElement); (all[i + d] ?? (d < 0 ? search.box.current : null))?.focus();
  };
  const row = (p: Part) => <button type="button" aria-current={p.id === selected?.id} onClick={() => visit(p)}><span>{p.name}</span>{stats[p.id]?.test?.passed ? <Icon name="check" /> : null}<small>{stats[p.id]?.test?.passed ? <span className="sr">Learned. </span> : null}{p.level > 1 ? LEVELS[p.level - 1]!.name : ''}</small></button>;
  const branch = (n: Node): React.ReactNode => <li key={n.name}>{n.part ? row(n.part) : <span className="group">{n.name}</span>}{n.kids.length > 0 && <ul>{n.kids.map(branch)}</ul>}</li>;
  const toggle = (id: string) => setShown((s) => { const next = new Set(s); if (!next.delete(id)) next.add(id); return next; });
  return (
    <section className={`side tree ${open ? 'open' : ''}`} aria-label="Parts" onKeyDown={walk}>
      <SearchBox search={search} pick={visit} />
      <div ref={list} className="scroll">
        {search.active ? <Found search={search} data={data} unit={unit} selected={selected} pick={visit} />
          : <ul>{data.atlas.units.map((u) => <li key={u.id} className="branch"><button type="button" className={`head ${u.id === unit.id ? 'here' : ''}`} aria-expanded={shown.has(u.id)} onClick={() => toggle(u.id)} onDoubleClick={() => go(`/explore/${u.id}`)}><Icon name="chevron" /><span>{u.title}</span></button>
            {shown.has(u.id) && <>{u.id !== unit.id && <Button kind="quiet" className="open" onClick={() => go(`/explore/${u.id}`)}>Show this unit</Button>}<ul>{trees.get(u.id)!.map(branch)}</ul></>}</li>)}</ul>}
      </div>
    </section>
  );
}

// ---------- card ----------
function PartCard({ part, close, open, data, inUnit }: { part: Part; close: () => void; open: (p: Part) => void; data: Data; inUnit: boolean }) {
  const card = CARDS[part.id], stats = useStore((s) => s.stats[part.id]), next = MODES.find((m) => !stats?.[m.id]?.passed && (m.about === 'place' || card?.clues)) ?? MODES.find((m) => m.id === 'recall')!, also = alsoKnown(part), latin = part.terms[0]?.latin;
  const inside = data.atlas.parts.filter((p) => p.unit === part.unit && p.id !== part.id && p.meshes.length < part.meshes.length && p.meshes.every((m) => part.meshes.includes(m)));
  return (
    <article className="card" aria-labelledby="card-title">
      <Button kind="quiet" icon="close" aria-label="Close the card" onClick={close} />
      <h2 id="card-title">{part.name}</h2>
      <p className="aside">{[also.length ? `Also called ${also.join(' or ')}` : '', latin && latin !== part.name ? <i key="l" lang="la">{latin}</i> : ''].filter(Boolean).map((x, i) => <span key={i}>{i > 0 && ' · '}{x}</span>)}</p>
      {card && <>
        {!card.verified && <p className="unverified"><Icon name="info" />Unverified: not yet checked against its source</p>}
        <p>{card.what}</p>
        <h3>What it does</h3><p>{card.does}</p>
        <h3>Why it matters</h3><p>{card.link}</p>
      </>}
      {inside.length > 0 && <><h3>Made up of</h3><p className="chips">{inside.map((p) => <button type="button" key={p.id} onClick={() => open(p)}>{p.name}</button>)}</p></>}
      {part.note && <p className="aside">{part.note}</p>}
      {card && <p className="source">{card.sources.length > 1 ? 'Sources: ' : 'Source: '}{card.sources.map((s, i) => <span key={s.url}>{i > 0 && '; '}<a href={s.url} target="_blank" rel="noreferrer">{s.title}</a></span>)}</p>}
      <Button kind="main" onClick={() => go(`/practice/${part.unit}/${next.id}/${part.id}`)}>Practice this</Button>
      {!inUnit && <Button className="wide" onClick={() => open(part)}>Open its unit: {data.unit.get(part.unit)!.title}</Button>}
    </article>
  );
}

// ---------- labels ----------
/** Names pinned to surfaces that can be seen. Worked out when the camera comes to rest, moved along while it turns. */
function Labels({ parts, look, data, selected, apart }: { parts: Part[]; look: ReturnType<typeof exploreLook>; data: Data; selected: Part | null; apart: number }) {
  const stage = useStage((s) => s.stage), box = useRef<HTMLDivElement>(null), [shown, setShown] = useState<{ part: Part; at: Parameters<NonNullable<typeof stage>['screen']>[0] }[]>([]);
  useEffect(() => {
    if (!stage) return; let t = 0;
    const work = () => {
      const ids = new Set([...look].filter(([, p]) => p.kind !== 'ghost').map(([id]) => partOfMesh(data.atlas, id)?.id)), some = parts.filter((p) => ids.has(p.id));
      const found = stage.anchors(some), placed: { x: number; y: number; w: number }[] = [], out: typeof shown = [];
      for (const p of some.sort((a, b) => Number(b.id === selected?.id) - Number(a.id === selected?.id) || a.level - b.level)) {
        const at = found.get(p.id); if (!at) continue; const { x, y } = stage.screen(at), w = p.name.length * 7.5 + 16;
        if (placed.some((q) => Math.abs(q.y - y) < 24 && Math.abs(q.x - x) < (q.w + w) / 2)) continue; placed.push({ x, y, w }); out.push({ part: p, at });
      }
      setShown(out);
    };
    const soon = () => { clearTimeout(t); t = window.setTimeout(work, 120); }; soon(); const off = stage.onRest(soon);
    return () => { clearTimeout(t); off(); };
  }, [stage, parts, look, data, selected, apart]);
  useEffect(() => {
    if (!stage) return; const move = () => shown.forEach((l, i) => { const el = box.current?.children[i] as HTMLElement | undefined, { x, y } = stage.screen(l.at); if (el) el.style.transform = `translate(${x}px, ${y}px)`; });
    move(); return stage.onFrame(move);
  }, [stage, shown]);
  return <div className="labels" ref={box} aria-hidden="true">{shown.map((l) => <span key={l.part.id} className={l.part.id === selected?.id ? 'on' : ''}><b>{l.part.name}</b></span>)}</div>;
}
