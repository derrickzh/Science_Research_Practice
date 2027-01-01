// Pieces that every kind of round uses: the clock, the header, saving, feedback, the end screen.
import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { CARDS, partsOf, type Data } from '../data/atlas';
import { nextUp, useProgress, wonSince } from '../data/progress';
import { useStore } from '../data/store';
import { MODES, type Mode, type Part, type Unit } from '../data/types';
import { ActiveClock } from '../logic/clock';
import { summary, type Finished, type Note } from '../logic/session';
import { mainView, practiceLook, whereFrame, whereLook } from '../scene/looks';
import { partView } from '../scene/stage';
import { useFiles, useStage } from '../scene/Viewer';
import { Button, clockText, Facing, go, Icon, TopControls } from './bits';
import { play } from './sound';

const now = () => Date.now();
const ANSWERS: Record<Finished['mode'], string> = { review: 'still known', daily: 'right first time', learn: 'named without a miss', cards: 'marked as known', find: 'found first time', quiz: 'right first time', recall: 'named from memory', match: 'paired first time', both: 'named and explained first time', trace: 'found and named first time' };

/** Time spent on this round. It stops after 60 seconds without input, and while the page is hidden. */
export function useClock(stopped: boolean) {
  const clock = useRef(new ActiveClock()), [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (stopped) return; const c = clock.current, touch = () => c.input(now()), hide = () => (document.hidden ? c.hide(now()) : c.input(now()));
    touch(); const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'input'] as const;
    events.forEach((e) => addEventListener(e, touch, { passive: true })); document.addEventListener('visibilitychange', hide); const t = setInterval(redraw, 500);
    return () => { events.forEach((e) => removeEventListener(e, touch)); document.removeEventListener('visibilitychange', hide); clearInterval(t); };
  }, [stopped]);
  return useMemo(() => ({ read: () => clock.current.read(now()), running: () => clock.current.running(now()) }), []);
}

export type Clock = ReturnType<typeof useClock>;

/** The name of a step, or of a round that mixes units. */
export const titleOf = (mode: Finished['mode']) => (mode === 'review' ? 'Reviews' : mode === 'daily' ? 'Daily 10' : MODES.find((m) => m.id === mode)!.name);
type Playing = Finished & { at: number; streak: number; done: boolean; nudge: number };
/** Where the answers of a mixed round belong. `daily`: the numbers of the whole Daily 10, or null for a repeat, which is not kept as a result. */
export interface Booking { items: { part: Part; mode: Mode }[]; from?: 'review' | 'daily'; round: (t: { clean: number; total: number; ms: number }) => { clean: number; total: number; ms: number } | null }
/** Saves each answer as soon as it is given, and the round at the end. Plays the sounds. */
export function useSaving(s: Playing, unit: Unit | null, booking?: Booking) {
  const { answer, round } = useStore(), saved = useRef(0), { mode } = s;
  useEffect(() => {
    const { muted } = useStore.getState().settings;
    for (; saved.current < s.results.length; saved.current++) { const r = s.results[saved.current]!, item = booking?.items[saved.current]; answer({ ...r, mode: item?.mode ?? (mode as Mode), unit: item?.part.unit ?? unit!.id, at: now(), ...(booking?.from && { from: booking.from }) }); if (!s.done && r.clean) play('right', muted, s.streak); }
    if (s.done && s.parts.length) { const t = booking ? booking.round(summary(s)) : summary(s); if (t) round({ mode, unit: unit?.id ?? 'mixed', at: now(), ms: t.ms, clean: t.clean, total: t.total, score: s.score }); play('end', muted); }
  }, [s.results.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (s.nudge) play('wrong', useStore.getState().settings.muted); }, [s.nudge]);
}
/** Escape leaves the round. The model starts whole and turnable. */
export function useRoundStage() {
  const stage = useStage((q) => q.stage);
  useEffect(() => { stage?.spread(0); stage?.setTool('rotate'); return () => stage?.setHover([]); }, [stage]);
  useEffect(() => { const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') leave(); }; addEventListener('keydown', esc); return () => removeEventListener('keydown', esc); }, []);
  return stage;
}

/** Back to the unit this round belongs to, #/practice/<unit>/<step>, or to Today from a mixed round. */
const leave = () => { const [, screen, unit] = location.hash.split('/'); go(screen === 'practice' ? `/unit/${unit}` : '/'); };

export function RoundTop({ s, clock }: { s: Playing; clock: Clock }) {
  return (
    <header className="top play">
      <Button kind="quiet" icon="close" aria-label="Leave this round" title="Leave this round (Esc). Answers so far are saved." onClick={leave} />
      <h1>{titleOf(s.mode)}</h1>
      <ol className="track" aria-label={s.mode === 'learn' ? `Named ${s.results.length} of ${s.parts.length}` : `Question ${s.at + 1} of ${s.parts.length}`}>{s.parts.map((_p, i) => <li key={i} className={i === s.at ? 'here' : i > s.at ? '' : s.results[i]?.clean ? 'yes' : 'no'} />)}</ol>
      <dl className="tally">
        <div><dt>Score</dt><dd>{s.score}</dd></div>
        <div><dt>Streak</dt><dd>{s.streak}</dd></div>
        <div className={clock.running() ? '' : 'paused'}><dt>{clock.running() ? 'Time' : 'Paused'}</dt><dd>{clockText(clock.read())}</dd></div>
      </dl>
      <TopControls />
    </header>
  );
}

/** Feedback line. Right and wrong differ by icon and words, not only by color. */
export function Message({ s, idle }: { s: { note: Note | null }; idle: string }) {
  const n = s.note;
  return <p className={`note ${n?.tone ?? ''}`} role="status">{n ? <><Icon name={n.tone === 'right' ? 'check' : n.tone === 'wrong' ? 'cross' : 'info'} /><span>{n.text}</span></> : <span>{idle}</span>}</p>;
}

/** Keeps the cursor in the answer box, so a round never needs the mouse. */
export function useKeepFocus(key: unknown) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, [key]);
  useEffect(() => {
    const back = (e: PointerEvent) => { if (!(e.target as Element).closest('button, a, input, select')) setTimeout(() => ref.current?.focus({ preventScroll: true })); };
    addEventListener('pointerup', back); return () => removeEventListener('pointerup', back);
  }, []);
  return ref;
}
export const plainInput = { autoComplete: 'off', autoCorrect: 'off', autoCapitalize: 'none', spellCheck: false, enterKeyHint: 'next' } as const;

/** A small picture of one structure, lit. */
export function Snapshot({ part, unit, ready, label }: { part: Part; unit: Unit; ready: boolean; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null), stage = useStage((s) => s.stage), theme = useStore((s) => s.settings.theme);
  useEffect(() => {
    if (!stage || !ready) return;
    const t = setTimeout(() => ref.current?.getContext('2d')?.putImageData(stage.snapshot(practiceLook(part, unit), partView(part.camera, 0.8), 240, 160), 0, 0), 60);
    return () => clearTimeout(t);
  }, [part, unit, stage, ready, theme]);
  return <canvas ref={ref} width={240} height={160} role="img" aria-label={label} />;
}
const SHELL_FILE = ['shell'];
/** The same structure from the same side, but from far enough away to show the whole brain or unit, with a ring around it. Only for parts that the main view shows close up. */
export function Where({ part, data, unit, ready }: { part: Part; data: Data; unit: Unit; ready: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), stage = useStage((s) => s.stage), theme = useStore((s) => s.settings.theme), outline = useFiles(SHELL_FILE), frame = useMemo(() => whereFrame(part, unit, partsOf(data, unit)), [part, data, unit]);
  useEffect(() => {
    if (!stage || !ready || !outline || !frame) return;
    const t = setTimeout(() => {
      const c = ref.current?.getContext('2d'); if (!c) return; const { width, height } = c.canvas, view = { dir: part.camera.dir, target: frame.at, radius: frame.reach, zoom: 1 }, { x, y } = stage.spotIn(view, width, height, part.camera.target);
      c.putImageData(stage.snapshot(whereLook(part, unit), view, width, height), 0, 0);
      const r = Math.max(18, (part.camera.radius / frame.reach) * height * 0.55), style = getComputedStyle(c.canvas); for (const [color, line] of [[style.backgroundColor, 10], [style.color, 4]] as const) { c.strokeStyle = color; c.lineWidth = line; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); }
    }, 60);
    return () => clearTimeout(t);
  }, [part, unit, stage, ready, outline, theme, frame]);
  return frame ? <aside className="next where"><h2>Where it sits</h2><canvas ref={ref} width={360} height={240} role="img" aria-label="Where the lit structure sits" /></aside> : null;
}
export const Aside = ({ title, children }: { title: string; children: ReactNode }) => <aside className="next"><h2>{title}</h2>{children}</aside>;

/** Fastest finished match with this many pairs, this one included. */
function useBest(s: Finished, unit: Unit | null) {
  const rounds = useStore((q) => q.rounds), mine = summary(s);
  return Math.min(mine.ms, ...rounds.filter((r) => r.mode === s.mode && r.unit === unit?.id && r.total === mine.total).map((r) => r.ms));
}

/** `again` starts another round of the same kind. Null where there is none left. `unit` is null for a round that mixes units. */
export function End({ s, data, unit, again }: { s: Finished; data: Data; unit: Unit | null; again: ((parts?: Part[]) => void) | null }) {
  const t = summary(s), stage = useStage((q) => q.stage), theme = useStore((q) => q.settings.theme), [show, setShow] = useState<Part | null>(t.missed[0] ?? null), lit = show ?? s.parts.at(-1)!, home = data.unit.get(lit.unit)!, loaded = useFiles(home.files);
  const progress = useProgress(data), log = useStore((q) => q.log), since = log[log.length - s.results.length]?.at ?? 0, won = useMemo(() => wonSince(data, since), [data, since, log]), goalMet = progress.left === 0;
  useEffect(() => { if (stage && loaded) { stage.paint(practiceLook(lit, home)); } }, [stage, loaded, lit, home, theme]);
  useEffect(() => { if (stage && loaded) stage.view(mainView(lit)); }, [stage, loaded, lit]);
  // The name is taken as soon as it is complete, so an Enter out of habit lands here. Let the result be seen first.
  useEffect(() => { const since = performance.now(), stop = (e: KeyboardEvent) => { if (e.key === 'Enter' && performance.now() - since < 900) { e.preventDefault(); e.stopPropagation(); } }; addEventListener('keydown', stop, true); return () => removeEventListener('keydown', stop, true); }, []);
  const mode = MODES.find((m) => m.id === s.mode), best = useBest(s, unit), after = MODES[MODES.findIndex((m) => m.id === s.mode) + 1];
  // Follow the plan from here, unless this unit is not its turn yet: then the next step of the same unit makes more sense.
  const inPlan = !unit || progress.next.kind !== 'step' || progress.next.step.unit.id === unit.id || !progress.open.some((q) => q.unit.id === unit.id), plan = nextUp(progress), up = inPlan ? (s.mode === 'daily' && plan.to === '/daily' ? undefined : plan) : after && { text: after.name, to: `/practice/${unit.id}/${after.id}` }, missed = t.missed.length > 0;
  const onward = () => { if (!up) return; if (location.hash === `#${up.to}`) again?.(); else go(up.to); }, repeat = up && location.hash === `#${up.to}`;
  return (
    <>
      <header className="top play"><Button kind="quiet" icon="close" aria-label={unit ? 'Back to the unit' : 'Back to Today'} onClick={leave} /><h1>{titleOf(s.mode)}</h1><TopControls /></header>
      <section className="side end" aria-labelledby="end-title">
        <h2 id="end-title" tabIndex={-1}><strong>{t.clean} of {t.total}</strong> {ANSWERS[s.mode]}</h2>
        {won.length > 0 && <ul className="won" role="status">{won.map((a) => <li key={a.id}><Icon name="star" /><b>{a.name}</b><span>{a.line}</span></li>)}</ul>}
        <dl className="facts">
          <div><dt>Accuracy</dt><dd>{t.accuracy}%</dd></div><div><dt>Time</dt><dd>{clockText(t.ms)}</dd></div><div><dt>Score</dt><dd>{s.score}</dd></div>{s.mode === 'match' ? <div><dt>Best time, {t.total} pairs</dt><dd>{clockText(best)}</dd></div> : <div><dt>Best streak</dt><dd>{s.best}</dd></div>}
        </dl>
        <p className={`goal ${goalMet ? 'met' : ''}`}>{goalMet ? <><Icon name="check" />Today’s goal is reached: {Math.floor(progress.spent / 60_000)} minutes.</> : `${Math.floor(progress.spent / 60_000)} of ${progress.goal} minutes today`}</p>
        <div className="actions">
          {missed && again && <Button kind="main" autoFocus onClick={() => again([...new Set(t.missed)])}>{s.mode === 'cards' ? 'Go over these again' : 'Retry misses'}</Button>}
          {up && (!repeat || again) && <Button kind={missed && again ? 'plain' : 'main'} autoFocus={!(missed && again)} onClick={onward}>{repeat ? 'Another round' : `Next: ${up.text}`}</Button>}
          {!repeat && again && unit && <Button onClick={() => again()}>Another round</Button>}
          <Button onClick={leave}>{unit ? 'Back to the unit' : 'Back to Today'}</Button>
        </div>
        {missed && <>
          <h3>{s.mode === 'cards' ? 'Still learning' : 'Missed'}</h3>
          <ul className="missed">{[...new Set(t.missed)].map((p) => <li key={p.id}><button type="button" aria-pressed={p.id === show?.id} onClick={() => setShow(p)}><Icon name="cross" />{p.name}</button></li>)}</ul>
        </>}
        {show && <p className="aside">Lit on the model: {data.part.get(show.id)!.name}{mode?.about !== 'place' && <span className="told">{CARDS[show.id]!.does}</span>}</p>}
      </section>
      <div className="over"><Facing /></div>
    </>
  );
}
