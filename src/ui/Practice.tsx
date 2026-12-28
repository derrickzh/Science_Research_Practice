import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { alsoKnown, functionOf, partsOf, poolFor, type Data } from '../data/atlas';
import { useStore } from '../data/store';
import type { Mode, Part, Unit } from '../data/types';
import { pickRound } from '../logic/rounds';
import { start, step, type Action, type Session } from '../logic/session';
import { findLook, findView, frameOf, partOfMesh, practiceLook } from '../scene/looks';
import { partView } from '../scene/stage';
import { useFiles } from '../scene/Viewer';
import { Button, Facing } from './bits';
import { Aside, Does, End, Message, plainInput, RoundTop, Snapshot, useClock, useKeepFocus, useRoundStage, useSaving, Where } from './round';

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
  const choices = useMemo(() => {
    if (mode !== 'find') return []; const seen = new Set<Part>();
    for (const [id, p] of findLook(target, unit)) { const q = p.kind === 'base' && partOfMesh(data.atlas, id); if (q) seen.add(q); }
    return [...seen];
  }, [mode, target, unit, data]);
  useEffect(() => {
    if (!stage || !ready || s.done) return;
    stage.paint(mode === 'find' ? findLook(target, unit, { target: reveal, wrong: s.clicked ? data.part.get(s.clicked) : null, cursor: choices[cursor] }) : practiceLook(target, unit));
  }, [stage, ready, theme, target, s.done, reveal, s.clicked, cursor, choices, mode, unit, data]);
  useEffect(() => { if (stage && ready && !s.done) stage.view(mode === 'find' ? findView(target, frameOf(partsOf(data, unit))) : partView(target.camera), s.at > 0); }, [stage, ready, target, s.done, s.at, mode, data, unit]);

  // Find it: hover, click, or arrow keys and Enter.
  const choose = useCallback((part: Part | null, hit: boolean) => send({ do: 'pick', partId: part?.id ?? null, name: part?.name ?? '', right: hit, ms: clock.read() }), [clock]);
  useEffect(() => {
    if (mode !== 'find' || !stage || !ready || s.done) return;
    const el = document.querySelector<HTMLCanvasElement>('.view canvas')!; let down: [number, number] | null = null;
    const press = (e: PointerEvent) => { down = [e.clientX, e.clientY]; };
    const lift = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; down = null; stage.setHover([]);
      if (reveal) return send({ do: 'next', ms: clock.read() });
      const id = stage.pick(e.clientX, e.clientY); choose(id ? partOfMesh(data.atlas, id) : null, !!id && target.meshes.includes(id));
    };
    const move = (e: PointerEvent) => { if (e.buttons || e.pointerType === 'touch' || reveal) return; const id = stage.pick(e.clientX, e.clientY); stage.setHover(id ? partOfMesh(data.atlas, id)?.meshes ?? [id] : []); el.style.cursor = id ? 'pointer' : ''; };
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) return;
      if (e.key === 'Enter') { e.preventDefault(); if (reveal) send({ do: 'next', ms: clock.read() }); else { const c = choices[cursor]; if (c) choose(c, c.meshes.every((m) => target.meshes.includes(m))); } }
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (d && !reveal) { e.preventDefault(); setCursor((c) => (c < 0 ? (d > 0 ? 0 : choices.length - 1) : (c + d + choices.length) % choices.length)); }
      if (e.key === 'Tab' && !e.shiftKey && !reveal && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); send({ do: 'reveal' }); }
    };
    el.addEventListener('pointerdown', press); el.addEventListener('pointerup', lift); el.addEventListener('pointermove', move); addEventListener('keydown', key);
    return () => { el.style.cursor = ''; el.removeEventListener('pointerdown', press); el.removeEventListener('pointerup', lift); el.removeEventListener('pointermove', move); removeEventListener('keydown', key); };
  }, [mode, stage, ready, s.done, reveal, target, choices, cursor, choose, data, clock]);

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

type Box = { s: Session; part: Part; send: (a: Action) => void; read: () => number };

/** Nothing but the lit structure. What it does can be asked for, and then the answer counts as helped. */
function TestBox({ s, part, send, read }: Box) {
  const ref = useKeepFocus(s.at), about = functionOf(part), also = alsoKnown(part), before = s.parts[s.at - 1];
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); send({ do: 'submit', ms: read() }); }
    else if (e.key === 'Tab' && !e.shiftKey && !s.revealed) { e.preventDefault(); send({ do: 'reveal' }); }
    else if (e.key === '?') { e.preventDefault(); if (about) send({ do: 'hint' }); }
  };
  const back = (f: () => void) => () => { f(); ref.current?.focus({ preventScroll: true }); };
  return (
    <>
      <Message s={s} more={s.note?.tone === 'right' && before ? functionOf(before) : undefined} idle={s.revealed ? 'Type it once to fix it in memory, or press Enter to go on.' : 'What is the lit structure called?'} />
      {s.revealed && <p className="letters find">{part.name}{also.length > 0 && <small>Also called {also.join(' or ')}</small>}</p>}
      {about && (s.hints > 0 || s.revealed) && <Does text={about} />}
      <div className="entry">
        <input key={s.nudge} className={s.nudge ? 'shake' : ''} ref={ref} autoFocus {...plainInput} aria-label="Name of the lit structure" placeholder="Type the name" value={s.text} onChange={(e) => send({ do: 'text', text: e.target.value, ms: read() })} onKeyDown={key} />
        <Button kind="main" onClick={back(() => send({ do: 'submit', ms: read() }))}>{s.revealed && !s.text ? 'Next' : 'Check'}<kbd>Enter</kbd></Button>
        {about && <Button disabled={s.revealed || s.hints > 0} title="Counts as helped" onClick={back(() => send({ do: 'hint' }))}>What it does<kbd>?</kbd></Button>}
        <Button disabled={s.revealed} onClick={back(() => send({ do: 'reveal' }))}>Show answer<kbd>Tab</kbd></Button>
      </div>
    </>
  );
}

function FindBox({ s, part, send, read, cursor, total }: Box & { cursor: number; total: number }) {
  const reveal = s.clicked !== null || s.revealed, also = alsoKnown(part);
  return (
    <>
      <Message s={s} idle={s.revealed ? 'Here it is.' : 'Click this structure on the model.'} />
      <p className="letters find">{part.name}</p>
      <div className="entry">
        {reveal ? <Button kind="main" autoFocus onClick={() => send({ do: 'next', ms: read() })}>Next<kbd>Enter</kbd></Button>
          : <Button onClick={(e) => { e.currentTarget.blur(); send({ do: 'reveal' }); }}>Show me<kbd>Tab</kbd></Button>}
        <p className="aside" aria-live="polite">{cursor >= 0 && !reveal ? `Structure ${cursor + 1} of ${total}. Press Enter to choose it.` : also.length ? `Also called ${also.join(' or ')}` : reveal ? '' : 'Or use the arrow keys, then Enter.'}</p>
      </div>
    </>
  );
}

/** A small picture of the structure that comes next. In Find it, a picture would give the place away, so it shows the name. */
function Next({ part, unit, mode, ready }: { part?: Part; unit: Unit; mode: Mode; ready: boolean }) {
  return <Aside title={part ? 'Next' : 'Last one'}>{part && (mode === 'find' ? <p>{part.name}</p> : <Snapshot part={part} unit={unit} ready={ready} label="Preview of the next structure" />)}</Aside>;
}
