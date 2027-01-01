import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { alsoKnown, partsOf, poolFor, type Data } from '../data/atlas';
import { useStore } from '../data/store';
import type { Mode, Part, Unit } from '../data/types';
import { pickRound } from '../logic/rounds';
import { start, step, type Action, type Session } from '../logic/session';
import { findLook, findView, frameOf, mainView, partOfMesh, practiceLook } from '../scene/looks';
import { useFiles, useStage } from '../scene/Viewer';
import { Button, Facing } from './bits';
import { Aside, End, Message, plainInput, RoundTop, Snapshot, useClock, useKeepFocus, useRoundStage, useSaving, Where } from './round';

export function Practice({ data, unit, mode, focus }: { data: Data; unit: Unit; mode: Mode; focus: string | null }) {
  const level = useStore((s) => s.settings.level), ready = useFiles(unit.files);
  const first = focus ? data.part.get(focus) : undefined;
  const pick = useCallback(() => {
    const pool = poolFor(data, unit, level, mode), round = pickRound(pool, useStore.getState().stats, mode);
    if (!first) return round;
    const rest = round.filter((p) => p.id !== first.id).slice(0, Math.max(7, round.length) - 1), k = mode === 'recall' ? 2 : 0; // its card was just open, so other questions come first
    return [...rest.slice(0, k), first, ...rest.slice(k)];
  }, [data, unit, level, mode, first]);
  const [round, setRound] = useState<{ n: number; parts: Part[] }>(() => ({ n: 0, parts: pick() }));
  return <Round key={round.n} data={data} unit={unit} mode={mode} parts={round.parts} ready={ready} again={(parts) => setRound({ n: round.n + 1, parts: parts ?? pick() })} />;
}

function Round({ data, unit, mode, parts, ready, again }: { data: Data; unit: Unit; mode: Mode; parts: Part[]; ready: boolean; again: (parts?: Part[]) => void }) {
  const [s, send] = useReducer((q: Session, a: Action) => step(q, a, data.judge), null, () => start(mode, parts));
  const stage = useRoundStage(), theme = useStore((q) => q.settings.theme), clock = useClock(s.done);
  const target = s.parts[s.at]!, reveal = s.revealed || s.clicked !== null, [cursor, setCursor] = useState(-1);

  useSaving(s, unit);
  useEffect(() => setCursor(-1), [s.at]);

  // What the 3D view shows.
  const choices = useMemo(() => (mode === 'find' ? findChoices(data, target, unit) : []), [mode, target, unit, data]);
  useEffect(() => {
    if (!stage || !ready || s.done) return;
    stage.paint(mode === 'find' ? findLook(target, unit, { target: reveal, wrong: s.clicked ? data.part.get(s.clicked) : null, cursor: choices[cursor] }) : practiceLook(target, unit));
  }, [stage, ready, theme, target, s.done, reveal, s.clicked, cursor, choices, mode, unit, data]);
  useEffect(() => { if (stage && ready && !s.done) stage.view(mode === 'find' ? findView(target, frameOf(partsOf(data, unit))) : mainView(target), s.at > 0); }, [stage, ready, target, s.done, s.at, mode, data, unit]);

  useFindInput({ on: mode === 'find' && ready && !s.done, data, unit, target, reveal, choices, cursor, setCursor, send, read: clock.read });

  if (s.done) return <End s={s} data={data} unit={unit} again={again} />;
  return (
    <>
      <RoundTop s={s} clock={clock} />
      <section className="answer" aria-label="Your answer">
        <div className="ask">
          {mode === 'find' && <FindBox s={s} part={target} send={send} read={clock.read} cursor={cursor} total={choices.length} />}
          {mode === 'recall' && <TestBox s={s} part={target} send={send} read={clock.read} />}
        </div>
        {mode === 'recall' && <Where part={target} data={data} unit={unit} ready={ready} />}
        <Next part={parts[s.at + 1]} unit={unit} mode={mode} ready={ready} />
      </section>
      <div className="over"><Facing /></div>
    </>
  );
}

/** Everything on the model that could be meant, for the arrow keys. */
export function findChoices(data: Data, target: Part, unit: Unit): Part[] {
  const seen = new Set<Part>(); for (const [id, p] of findLook(target, unit)) { const q = p.kind === 'base' && partOfMesh(data.atlas, id); if (q) seen.add(q); } return [...seen];
}
const NONE: Part[] = [];
/** `fits`: other parts that the question could describe as well. */
interface Finding { on: boolean; data: Data; unit: Unit; target: Part; reveal: boolean; choices: Part[]; fits?: Part[]; cursor: number; setCursor: (f: (c: number) => number) => void; send: (a: Action) => void; read: () => number }
/** Find it: hover, click, or arrow keys and Enter. */
export function useFindInput({ on, data, unit, target, reveal, choices, fits = NONE, cursor, setCursor, send, read }: Finding) {
  const stage = useStage((q) => q.stage);
  const choose = useCallback((part: Part | null, hit: boolean) => { const other = part && !hit ? fits.find((f) => part.meshes.every((m) => f.meshes.includes(m))) : undefined; send({ do: 'pick', partId: part?.id ?? null, name: (other ?? part)?.name ?? '', right: hit, fits: !!other, ms: read() }); }, [send, read, fits]);
  useEffect(() => {
    if (!on || !stage) return;
    const el = document.querySelector<HTMLCanvasElement>('.view canvas')!; let down: [number, number] | null = null;
    const press = (e: PointerEvent) => { down = [e.clientX, e.clientY]; };
    const lift = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; down = null; stage.setHover([]);
      if (reveal) return send({ do: 'next', ms: read() });
      const id = stage.pickNear(e.clientX, e.clientY, e.pointerType === 'touch' ? 12 : 5, unit.layer === 'nerves' ? target.meshes : []); choose(id ? partOfMesh(data.atlas, id) : null, !!id && target.meshes.includes(id));
    };
    const move = (e: PointerEvent) => { if (e.buttons || e.pointerType === 'touch' || reveal) return; const id = stage.pick(e.clientX, e.clientY); stage.setHover(id ? partOfMesh(data.atlas, id)?.meshes ?? [id] : []); el.style.cursor = id ? 'pointer' : ''; };
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) return;
      if (e.key === 'Enter') { e.preventDefault(); if (reveal) send({ do: 'next', ms: read() }); else { const c = choices[cursor]; if (c) choose(c, c.meshes.every((m) => target.meshes.includes(m))); } }
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (d && !reveal) { e.preventDefault(); setCursor((c) => (c < 0 ? (d > 0 ? 0 : choices.length - 1) : (c + d + choices.length) % choices.length)); }
      if (e.key === 'Tab' && !e.shiftKey && !reveal && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); send({ do: 'reveal' }); }
    };
    el.addEventListener('pointerdown', press); el.addEventListener('pointerup', lift); el.addEventListener('pointermove', move); addEventListener('keydown', key);
    return () => { el.style.cursor = ''; el.removeEventListener('pointerdown', press); el.removeEventListener('pointerup', lift); el.removeEventListener('pointermove', move); removeEventListener('keydown', key); };
  }, [on, stage, reveal, target, unit, choices, cursor, choose, data, send, read, setCursor]);
}

export type Box = { s: Session; part: Part; send: (a: Action) => void; read: () => number };

/** Nothing but the lit structure. */
export function TestBox({ s, part, send, read }: Box) {
  const ref = useKeepFocus(s.at), also = alsoKnown(part);
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); send({ do: 'submit', ms: read() }); }
    else if (e.key === 'Tab' && !e.shiftKey && !s.revealed) { e.preventDefault(); send({ do: 'reveal' }); }
  };
  const back = (f: () => void) => () => { f(); ref.current?.focus({ preventScroll: true }); };
  return (
    <>
      <Message s={s} idle={s.revealed ? 'Type it once to fix it in memory, or press Enter to go on.' : 'What is the lit structure called?'} />
      {s.revealed && <p className="letters find">{part.name}{also.length > 0 && <small>Also called {also.join(' or ')}</small>}</p>}
      <div className="entry">
        <input key={s.nudge} className={s.nudge ? 'shake' : ''} ref={ref} autoFocus {...plainInput} aria-label="Name of the lit structure" placeholder="Type the name" value={s.text} onChange={(e) => send({ do: 'text', text: e.target.value, ms: read() })} onKeyDown={key} />
        <Button kind="main" onClick={back(() => send({ do: 'submit', ms: read() }))}>{s.revealed && !s.text ? 'Next' : 'Check'}<kbd>Enter</kbd></Button>
        <Button disabled={s.revealed} onClick={back(() => send({ do: 'reveal' }))}>Show answer<kbd>Tab</kbd></Button>
      </div>
    </>
  );
}

export function FindBox({ s, part, send, read, cursor, total }: Box & { cursor: number; total: number }) {
  const reveal = s.clicked !== null || s.revealed, also = alsoKnown(part);
  return (
    <>
      <Message s={s} idle={s.revealed ? 'Here it is.' : 'Click this structure on the model.'} />
      <p className="letters find">{part.name}</p>
      <div className="entry">
        {reveal ? <Button kind="main" autoFocus onClick={() => send({ do: 'next', ms: read() })}>Next<kbd>Enter</kbd></Button>
          : <Button onClick={(e) => { e.currentTarget.blur(); send({ do: 'reveal' }); }}>Show me<kbd>Tab</kbd></Button>}
        <p className="aside" aria-live="polite">{cursor >= 0 && !reveal ? `Structure ${cursor + 1} of ${total}. Press Enter to choose it.` : also.length ? `Also called ${also.join(' or ')}` : reveal || matchMedia('(hover: none)').matches ? '' : 'Or use the arrow keys, then Enter.'}</p>
      </div>
    </>
  );
}

/** A small picture of the structure that comes next. In Find it, a picture would give the place away, so it shows the name. */
function Next({ part, unit, mode, ready }: { part?: Part; unit: Unit; mode: Mode; ready: boolean }) {
  return <Aside title={part ? 'Next' : 'Last one'}>{part && (mode === 'find' ? <p>{part.name}</p> : <Snapshot part={part} unit={unit} ready={ready} label="Preview of the next structure" />)}</Aside>;
}
