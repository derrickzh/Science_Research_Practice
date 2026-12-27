// Search through the parts of every unit. Press / to start typing.
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { Data } from '../data/atlas';
import type { Part, Unit } from '../data/types';
import { normalize } from '../logic/answers';

const MOST = 60;
export interface Search { box: RefObject<HTMLInputElement | null>; query: string; setQuery: (q: string) => void; active: boolean; found: Part[]; more: number }

/** Names that start with the words come first, then the open unit, then the lower level. */
export function findParts(data: Data, query: string, unit?: Unit): Part[] {
  const q = normalize(query); if (!q) return [];
  const rank = (p: Part) => { const names = data.judge.names.get(p.id)!.map((n) => n.key); return names.includes(q) ? 0 : names.some((n) => n.startsWith(q)) ? 1 : names.some((n) => n.includes(` ${q}`)) ? 2 : names.some((n) => n.includes(q)) ? 3 : 9; };
  return data.atlas.parts.map((p) => ({ p, r: rank(p) })).filter((x) => x.r < 9).sort((a, b) => a.r - b.r || Number(b.p.unit === unit?.id) - Number(a.p.unit === unit?.id) || a.p.level - b.p.level).map((x) => x.p);
}
export function useSearch(data: Data, unit?: Unit): Search {
  const box = useRef<HTMLInputElement>(null), [query, setQuery] = useState(''), all = useMemo(() => findParts(data, query, unit), [data, query, unit]);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === '/' && !(e.target instanceof HTMLInputElement && e.target.type !== 'range' && e.target.type !== 'radio')) { e.preventDefault(); box.current?.focus(); box.current?.select(); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  return { box, query, setQuery, active: normalize(query) !== '', found: all.slice(0, MOST), more: Math.max(0, all.length - MOST) };
}
export function SearchBox({ search: { box, query, setQuery, found }, pick }: { search: Search; pick: (p: Part) => void }) {
  const key = (e: React.KeyboardEvent) => { if (e.key === 'Enter' && found[0]) { pick(found[0]); setQuery(''); box.current?.blur(); } if (e.key === 'Escape') { e.stopPropagation(); setQuery(''); box.current?.blur(); } };
  return <label className="search"><span className="sr">Search all parts</span><input ref={box} type="text" placeholder="Search all parts" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={key} /><kbd>/</kbd></label>;
}
export function Found({ search: { query, found, more }, data, unit, selected, pick }: { search: Search; data: Data; unit?: Unit; selected?: Part | null; pick: (p: Part) => void }) {
  if (!found.length) return <p className="aside" role="status">No part matches “{query}”.</p>;
  return (
    <>
      <ul className="flat">{found.map((p) => <li key={p.id}><button type="button" aria-current={p.id === selected?.id} onClick={() => pick(p)}><span>{p.name}{p.unit !== unit?.id && <small>{data.unit.get(p.unit)!.title}</small>}</span></button></li>)}</ul>
      {more > 0 && <p className="aside">And {more} more. Type a little more to narrow it down.</p>}
    </>
  );
}
