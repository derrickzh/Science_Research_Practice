// Reviews and the Daily 10: rounds that mix units and kinds of question. Each question looks and works as in its own step.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { CARDS, partsOf, poolFor, spareFor, type Data } from '../data/atlas';
import { answeredToday, dailyFor, nowAt, roundOf, useToday } from '../data/progress';
import { useStore } from '../data/store';
import type { Part } from '../data/types';
import { seededBy } from '../logic/daily';
import { ask, type QuizAction } from '../logic/functions';
import { TRACKS } from '../logic/memory';
import { mixedStep, startMixed, type Item, type Mixed } from '../logic/mixed';
import { shuffle } from '../logic/rounds';
import type { Action, Session } from '../logic/session';
import { findLook, findView, frameOf, homeDir, homeMeshes, mainView, plainLook, practiceLook } from '../scene/looks';
import { useFiles } from '../scene/Viewer';
import { Button, Facing, go } from './bits';
import { OpenOrNext, Options, useOptionKeys, WriteBox } from './Functions';
import { FindBox, findChoices, TestBox, useFindInput } from './Practice';
import { Aside, End, Message, RoundTop, Snapshot, useClock, useRoundStage, useSaving, Where, type Booking } from './round';

/** A function question needs answers to choose from; the other kinds need only the part. */
function itemFor(data: Data, part: Part, mode: Item['mode'], random?: () => number): Item {
  if (mode !== 'quiz') return { part, mode }; const unit = data.unit.get(part.unit)!, { settings: { level }, stats } = useStore.getState();
  return { part, mode, question: ask(part, poolFor(data, unit, level, 'quiz'), CARDS, random ? {} : stats, random ?? Math.random, spareFor(data, unit, level)) };
}
const modeOf = (track: string) => TRACKS.find((t) => t.id === track)!.mode;

export function Review({ data }: { data: Data }) {
  const pick = useCallback((): Item[] => { const { due, next, weakest } = nowAt(data), list = due.length ? due : next.kind === 'refresh' || next.kind === 'daily' ? weakest() : []; return shuffle(list.slice(0, roundOf(list.length))).map((m) => itemFor(data, data.part.get(m.partId)!, modeOf(m.track))); }, [data]);
  const [round, setRound] = useState(() => ({ n: 0, items: pick() })), booking = useMemo<Booking>(() => ({ items: round.items, from: 'review', round: (t) => t }), [round]);
  const again = (missed?: Part[]) => setRound({ n: round.n + 1, items: missed ? round.items.filter((i) => missed.includes(i.part)).map((i) => itemFor(data, i.part, i.mode)) : pick() });
  if (!round.items.length) return <Nothing title="Reviews" text="Nothing is due right now." />;
  return <MixedRound key={round.n} kind="review" data={data} items={round.items} booking={booking} again={again} />;
}

export function Daily({ data }: { data: Data }) {
  const today = useToday(), [day] = useState(today), [round, setRound] = useState<{ n: number; items: Item[]; booking: Booking } | null>(null);
  useEffect(() => { // not while drawing, because the first look of the day stores the ten questions
    const asked = dailyFor(data, day), { log, rounds } = useStore.getState(), had = answeredToday(log, day), finished = rounds.some((r) => r.mode === 'daily' && r.day === day), left = finished ? asked : asked.filter((q) => !had.some((a) => a.partId === q.partId && a.mode === q.mode));
    const items = (left.length ? left : asked).map((q) => itemFor(data, data.part.get(q.partId)!, q.mode, seededBy(`${day} ${q.partId}`))), before = finished || !left.length ? [] : had;
    setRound({ n: 0, items, booking: { items, from: finished ? undefined : 'daily', round: (t) => (finished ? null : { clean: t.clean + before.filter((a) => a.clean).length, total: asked.length, ms: t.ms + before.reduce((n, a) => n + a.ms, 0) }) } });
  }, [data, day]);
  const retry = (missed: Part[]) => { if (round) { const items = round.items.filter((i) => missed.includes(i.part)).map((i) => itemFor(data, i.part, i.mode)); setRound({ n: round.n + 1, items, booking: { items, round: () => null } }); } };
  if (!round) return null;
  if (!round.items.length) return <Nothing title="Daily 10" text="There is nothing to ask yet." />;
  return <MixedRound key={round.n} kind="daily" data={data} items={round.items} booking={round.booking} again={(missed) => { if (missed) retry(missed); else go('/'); }} />;
}
const Nothing = ({ title, text }: { title: string; text: string }) => <section className="side end"><h2><strong>{title}</strong>{text}</h2><Button kind="main" autoFocus onClick={() => go('/')}>Back to Today</Button></section>;

interface Props { kind: Mixed['mode']; data: Data; items: Item[]; booking: Booking; again: (missed?: Part[]) => void }
function MixedRound({ kind, data, items, booking, again }: Props) {
  const [s, send] = useReducer((q: Mixed, a: Action | QuizAction) => mixedStep(q, a, data.judge), null, () => startMixed(kind, items)), stage = useRoundStage(), clock = useClock(s.done), theme = useStore((q) => q.settings.theme), { read } = clock;
  const { part, mode } = s.items[s.at]!, unit = data.unit.get(part.unit)!, ready = useFiles(unit.files), all = useMemo(() => [...new Set(items.flatMap((i) => data.unit.get(i.part.unit)!.files))], [items, data]), last = useRef<Part | null>(null); useFiles(all); // the next questions are on their way while I answer this one
  const quiz = 'questions' in s.cur ? s.cur : null, cur = s.cur as Session, q = quiz?.questions[0], open = quiz ? quiz.picked === null && !quiz.revealed : true, reveal = mode === 'find' && (cur.revealed || cur.clicked !== null), [cursor, setCursor] = useState(-1), placed = !quiz || q!.kind === 'what' || !open || quiz.lit;
  useSaving(s, null, booking); useEffect(() => { setCursor(-1); return () => { last.current = part; }; }, [s.at, part]);
  const choices = useMemo(() => (mode === 'find' ? findChoices(data, part, unit) : []), [mode, part, unit, data]);
  useEffect(() => {
    if (!stage || !ready || s.done) return;
    stage.paint(mode === 'find' ? findLook(part, unit, { target: reveal, wrong: cur.clicked ? data.part.get(cur.clicked) : null, cursor: choices[cursor] }) : placed ? practiceLook(part, unit) : plainLook(unit));
  }, [stage, ready, theme, s.done, part, unit, mode, reveal, cur.clicked, choices, cursor, placed, data]);
  useEffect(() => {
    if (!stage || !ready || s.done) return; const near = last.current?.unit === part.unit; // a jump across the body would only be dizzying
    if (mode === 'find') stage.view(findView(part, frameOf(partsOf(data, unit))), near); else if (placed) stage.view(mainView(part), near); else stage.fit(homeMeshes(data.atlas, unit), homeDir(unit), near);
  }, [stage, ready, s.done, s.at, part, unit, mode, placed, data]);
  useFindInput({ on: mode === 'find' && ready && !s.done, data, unit, target: part, reveal, choices, cursor, setCursor, send, read });
  useOptionKeys(!s.done && !!q && q.kind !== 'write', q ?? NONE, open, send, read);

  if (s.done) return <End s={s} data={data} unit={null} again={kind === 'daily' && !s.results.some((r) => !r.clean) ? null : again} />;
  const next = s.items[s.at + 1];
  return (
    <>
      <RoundTop s={s} clock={clock} />
      <section className={`answer mixed ${quiz ? 'quiz' : ''}`} aria-label="Your answer">
        <div className="ask">
          <p className="from">{unit.title}</p>
          {mode === 'find' && <FindBox s={cur} part={part} send={send} read={read} cursor={cursor} total={choices.length} />}
          {mode === 'recall' && <TestBox key={s.at} s={cur} part={part} send={send} read={read} />}
          {quiz && q && <>
            <Message s={quiz} idle={!open ? 'Here is the answer.' : q.kind === 'what' ? 'What does this structure do?' : 'Which structure is this about?'} />
            <p className={q.kind === 'what' ? 'letters find' : 'clue'}>{q.kind === 'what' ? q.part.name : q.clue.text}</p>
            {q.kind === 'write' ? <WriteBox key={s.at} s={quiz} part={q.part} label="Name of the structure" send={send} read={read} /> : <><Options q={q} picked={quiz.picked} open={open} pick={(partId) => send({ do: 'pick', partId, ms: read() })} /><OpenOrNext open={open} send={send} read={read} /></>}
          </>}
        </div>
        {mode === 'recall' && <Where part={part} data={data} unit={unit} ready={ready} />}
        <Upcoming item={next} data={data} />
      </section>
      <div className="over">{ready ? <Facing /> : <p className="busy">Loading {unit.title}…</p>}</div>
    </>
  );
}
const NONE = { part: {} as Part, kind: 'write', clue: { text: '', fits: [] }, options: [] } as Parameters<typeof useOptionKeys>[1];

/** What comes next. Only a naming question can show its picture; the others would give their answer away. */
function Upcoming({ item, data }: { item?: Item; data: Data }) {
  const unit = item && data.unit.get(item.part.unit)!, ready = useFiles(unit?.files ?? NO_FILES);
  return <Aside title={item ? 'Next' : 'Last one'}>{item && unit && (item.mode === 'recall' ? <Snapshot part={item.part} unit={unit} ready={ready} label="Preview of the next structure" /> : <p>{item.mode === 'find' ? 'Find a structure' : 'A function'}</p>)}</Aside>;
}
const NO_FILES: string[] = [];
