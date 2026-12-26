import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { alsoKnown, partsOf, type Data } from '../data/atlas';
import { useStore } from '../data/store';
import { MODES, type Mode, type Part, type Unit } from '../data/types';
import { ActiveClock } from '../logic/clock';
import { pickRound } from '../logic/rounds';
import { hintable, start, step, summary, type Action, type Session } from '../logic/session';
import { findLook, findView, partOfMesh, practiceLook } from '../scene/looks';
import { partView } from '../scene/stage';
import { useFiles, useStage } from '../scene/Viewer';
import { Button, clockText, Facing, go, Icon, TopControls } from './bits';
import { play } from './sound';

const now = () => Date.now();

/** Time spent on this round. It stops after 60 seconds without input, and while the page is hidden. */
function useClock(stopped: boolean) {
  const clock = useRef(new ActiveClock()), [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (stopped) return; const c = clock.current, touch = () => c.input(now()), hide = () => (document.hidden ? c.hide(now()) : c.input(now()));
    touch(); const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'input'] as const;
    events.forEach((e) => addEventListener(e, touch, { passive: true })); document.addEventListener('visibilitychange', hide); const t = setInterval(redraw, 500);
    return () => { events.forEach((e) => removeEventListener(e, touch)); document.removeEventListener('visibilitychange', hide); clearInterval(t); };
  }, [stopped]);
  return useMemo(() => ({ read: () => clock.current.read(now()), running: () => clock.current.running(now()) }), []);
}

export function Practice({ data, unit, mode, focus }: { data: Data; unit: Unit; mode: Mode; focus: string | null }) {
  const level = useStore((s) => s.settings.level), ready = useFiles(unit.files);
  const first = focus ? data.part.get(focus) : undefined;
  const pick = useCallback(() => {
    const pool = partsOf(data, unit).filter((p) => p.level <= level), round = pickRound(pool, useStore.getState().stats, mode);
    return first ? [first, ...round.filter((p) => p.id !== first.id)].slice(0, Math.max(7, round.length)) : round;
  }, [data, unit, level, mode, first]);
  const [round, setRound] = useState<{ n: number; parts: Part[] }>(() => ({ n: 0, parts: pick() }));
  return <Round key={round.n} data={data} unit={unit} mode={mode} parts={round.parts} ready={ready} again={(parts) => setRound({ n: round.n + 1, parts: parts ?? pick() })} />;
}

function Round({ data, unit, mode, parts, ready, again }: { data: Data; unit: Unit; mode: Mode; parts: Part[]; ready: boolean; again: (parts?: Part[]) => void }) {
  const [s, send] = useReducer((q: Session, a: Action) => step(q, a, data.judge), null, () => start(mode, parts));
  const stage = useStage((q) => q.stage), theme = useStore((q) => q.settings.theme), { answer, round } = useStore(), clock = useClock(s.done), saved = useRef(0);
  const target = s.parts[s.at]!, reveal = s.revealed || s.clicked !== null, [cursor, setCursor] = useState(-1);

  // Save each answer as soon as it is given, and the round at the end.
  useEffect(() => {
    const { muted } = useStore.getState().settings;
    for (; saved.current < s.results.length; saved.current++) { const r = s.results[saved.current]!; answer({ ...r, mode, unit: unit.id, at: now() }); if (!s.done && r.clean) play('right', muted, s.streak); }
    if (s.done && parts.length) { const t = summary(s); round({ mode, unit: unit.id, at: now(), ms: t.ms, clean: t.clean, total: t.total, score: s.score }); play('end', muted); }
  }, [s.results.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (s.nudge) play('wrong', useStore.getState().settings.muted); }, [s.nudge]);
  useEffect(() => { stage?.spread(0); stage?.setTool('rotate'); return () => stage?.setHover([]); }, [stage]);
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
  useEffect(() => { if (stage && ready && !s.done) stage.view(mode === 'find' ? findView(target) : partView(target.camera), s.at > 0); }, [stage, ready, target, s.done, s.at, mode]);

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
  useEffect(() => { const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') go('/'); }; addEventListener('keydown', esc); return () => removeEventListener('keydown', esc); }, []);

  if (s.done) return <End s={s} data={data} unit={unit} again={again} />;
  const title = MODES.find((m) => m.id === mode)!.name;
  return (
    <>
      <header className="top play">
        <Button kind="quiet" icon="close" aria-label="Leave this round" title="Leave this round (Esc). Answers so far are saved." onClick={() => go('/')} />
        <h1>{title}</h1>
        <ol className="track" aria-label={`Question ${s.at + 1} of ${parts.length}`}>{parts.map((p, i) => <li key={p.id} className={i === s.at ? 'here' : i > s.at ? '' : s.results[i]?.clean ? 'yes' : 'no'} />)}</ol>
        <dl className="tally">
          <div><dt>Score</dt><dd>{s.score}</dd></div>
          <div><dt>Streak</dt><dd>{s.streak}</dd></div>
          <div className={clock.running() ? '' : 'paused'}><dt>{clock.running() ? 'Time' : 'Paused'}</dt><dd>{clockText(clock.read())}</dd></div>
        </dl>
        <TopControls />
      </header>
      <section className="answer" aria-label="Your answer">
        <div className="ask">
          {mode === 'type' && <TypeBox s={s} part={target} send={send} read={clock.read} />}
          {mode === 'find' && <FindBox s={s} part={target} send={send} read={clock.read} cursor={cursor} total={choices.length} />}
          {mode === 'test' && <TestBox s={s} part={target} send={send} read={clock.read} />}
        </div>
        <Next part={parts[s.at + 1]} unit={unit} mode={mode} ready={ready} />
      </section>
      <div className="over"><Facing /></div>
    </>
  );
}

type Box = { s: Session; part: Part; send: (a: Action) => void; read: () => number };

/** Feedback line. Right and wrong differ by icon and words, not only by color. */
function Message({ s, idle }: { s: Session; idle: string }) {
  const n = s.note;
  return <p className={`note ${n?.tone ?? ''}`} role="status">{n ? <><Icon name={n.tone === 'right' ? 'check' : n.tone === 'wrong' ? 'cross' : 'info'} /><span>{n.text}</span></> : <span>{idle}</span>}</p>;
}

/** Keeps the cursor in the answer box, so a round never needs the mouse. */
function useKeepFocus(key: unknown) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, [key]);
  useEffect(() => {
    const back = (e: PointerEvent) => { if (!(e.target as Element).closest('button, a, input, select')) setTimeout(() => ref.current?.focus({ preventScroll: true })); };
    addEventListener('pointerup', back); return () => removeEventListener('pointerup', back);
  }, []);
  return ref;
}
const plainInput = { autoComplete: 'off', autoCorrect: 'off', autoCapitalize: 'none', spellCheck: false, enterKeyHint: 'next' } as const;

function Letters({ text, className }: { text: string; className: (i: number, c: string) => string }) {
  let at = 0;
  return <>{text.split(/(\s+)/).map((w, k) => { const from = at; at += w.length; return /^\s+$/.test(w) ? <span key={k} className={`gap ${className(from, w)}`}> </span> : <span key={k} className="word">{[...w].map((c, i) => <span key={i} className={className(from + i, c)}>{c}</span>)}</span>; })}</>;
}

function TypeBox({ s, part, send, read }: Box) {
  const ref = useKeepFocus(s.at), also = alsoKnown(part);
  return (
    <>
      <Message s={s} idle="Type the name. Spaces are optional." />
      <label className="typing">
        <span key={s.nudge} className={`letters ${s.nudge ? 'shake' : ''}`} aria-hidden="true"><Letters text={s.shown} className={(i) => (i < s.text.length ? 'typed' : i === s.text.length ? 'now' : 'faint')} /></span>
        <input ref={ref} {...plainInput} aria-label={`Type ${s.shown}`} value={s.text} onChange={(e) => send({ do: 'text', text: e.target.value, ms: read() })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); send({ do: 'submit', ms: read() }); } }} />
      </label>
      <p className="aside">{also.length ? <>Also called {also.join(' or ')}</> : ' '}</p>
    </>
  );
}

function TestBox({ s, part, send, read }: Box) {
  const ref = useKeepFocus(s.at), open = new Set(hintable(part.name).slice(0, s.hints)), show = (i: number, c: string) => i === 0 || open.has(i) || !/[\p{L}\p{N}]/u.test(c) || s.revealed;
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); send({ do: 'submit', ms: read() }); }
    else if (e.key === 'Tab' && !e.shiftKey && !s.revealed) { e.preventDefault(); send({ do: 'reveal' }); }
    else if (e.key === '?') { e.preventDefault(); send({ do: 'hint' }); }
  };
  const back = (f: () => void) => () => { f(); ref.current?.focus({ preventScroll: true }); };
  return (
    <>
      <Message s={s} idle={s.revealed ? 'Type it once to fix it in memory, or press Enter to go on.' : 'What is the lit structure called?'} />
      <p className={`letters blanks ${s.revealed ? 'shown' : ''}`} aria-label={s.revealed ? part.name : `Starts with ${part.name[0]}. ${part.name.split(' ').length} ${part.name.includes(' ') ? 'words' : 'word'}.`}>
        <Letters text={part.name} className={(i, c) => (show(i, c) ? 'typed' : 'blank')} />
      </p>
      <div className="entry">
        <input key={s.nudge} className={s.nudge ? 'shake' : ''} ref={ref} autoFocus {...plainInput} aria-label="Name of the lit structure" placeholder="Type the name" value={s.text} onChange={(e) => send({ do: 'text', text: e.target.value, ms: read() })} onKeyDown={key} />
        <Button kind="main" onClick={back(() => send({ do: 'submit', ms: read() }))}>{s.revealed && !s.text ? 'Next' : 'Check'}<kbd>Enter</kbd></Button>
        <Button disabled={s.revealed} onClick={back(() => send({ do: 'hint' }))}>Hint<kbd>?</kbd></Button>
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
  const ref = useRef<HTMLCanvasElement>(null), stage = useStage((s) => s.stage), theme = useStore((s) => s.settings.theme);
  useEffect(() => {
    if (!part || mode === 'find' || !stage || !ready) return;
    const t = setTimeout(() => ref.current?.getContext('2d')?.putImageData(stage.snapshot(practiceLook(part, unit), partView(part.camera, 0.8), 240, 160), 0, 0), 60);
    return () => clearTimeout(t);
  }, [part, unit, mode, stage, ready, theme]);
  return (
    <aside className="next">
      <h2>{part ? 'Next' : 'Last one'}</h2>
      {part && (mode === 'find' ? <p>{part.name}</p> : <canvas ref={ref} width={240} height={160} role="img" aria-label="Preview of the next structure" />)}
    </aside>
  );
}

function End({ s, data, unit, again }: { s: Session; data: Data; unit: Unit; again: (parts?: Part[]) => void }) {
  const t = summary(s), stage = useStage((q) => q.stage), theme = useStore((q) => q.settings.theme), [show, setShow] = useState<Part | null>(t.missed[0] ?? null);
  const after = MODES[MODES.findIndex((m) => m.id === s.mode) + 1];
  useEffect(() => { if (stage) stage.paint(practiceLook(show ?? s.parts.at(-1)!, unit)); }, [stage, show, unit, theme, s.parts]);
  useEffect(() => { if (stage) stage.view(partView((show ?? s.parts.at(-1)!).camera, 0.5)); }, [stage, show, s.parts]);
  // The name is taken as soon as it is complete, so an Enter out of habit lands here. Let the result be seen first.
  useEffect(() => { const since = performance.now(), stop = (e: KeyboardEvent) => { if (e.key === 'Enter' && performance.now() - since < 900) { e.preventDefault(); e.stopPropagation(); } }; addEventListener('keydown', stop, true); return () => removeEventListener('keydown', stop, true); }, []);
  const answers = s.mode === 'type' ? 'typed without slips' : s.mode === 'find' ? 'found first time' : 'named from memory';
  return (
    <>
      <header className="top play"><Button kind="quiet" icon="close" aria-label="Back to the unit" onClick={() => go('/')} /><h1>{MODES.find((m) => m.id === s.mode)!.name}</h1><TopControls /></header>
      <section className="side end" aria-labelledby="end-title">
        <h2 id="end-title" tabIndex={-1}><strong>{t.clean} of {t.total}</strong> {answers}</h2>
        <dl className="facts">
          <div><dt>Accuracy</dt><dd>{t.accuracy}%</dd></div><div><dt>Time</dt><dd>{clockText(t.ms)}</dd></div><div><dt>Score</dt><dd>{s.score}</dd></div><div><dt>Best streak</dt><dd>{s.best}</dd></div>
        </dl>
        <div className="actions">
          {t.missed.length > 0 && <Button kind="main" autoFocus onClick={() => again(t.missed)}>Retry misses</Button>}
          {!t.missed.length && after && <Button kind="main" autoFocus onClick={() => go(`/practice/${after.id}`)}>Go to {after.name}</Button>}
          <Button autoFocus={!t.missed.length && !after} onClick={() => again()}>Another round</Button>
          <Button onClick={() => go('/')}>Back to the unit</Button>
        </div>
        {t.missed.length > 0 && <>
          <h3>Missed</h3>
          <ul className="missed">{t.missed.map((p) => <li key={p.id}><button type="button" aria-pressed={p.id === show?.id} onClick={() => setShow(p)}><Icon name="cross" />{p.name}</button></li>)}</ul>
        </>}
        {show && <p className="aside">Lit on the model: {data.part.get(show.id)!.name}</p>}
      </section>
      <div className="over"><Facing /></div>
    </>
  );
}
