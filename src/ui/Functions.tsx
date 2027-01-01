// The steps about what each structure does: flashcards, function quiz, match, and the last two steps, which join function with name and place.
import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { alsoKnown, CARDS, partsOf, poolFor, spareFor, type Data } from '../data/atlas';
import { useStore } from '../data/store';
import type { Mode, Part, Unit } from '../data/types';
import { ask, bothStep, deckStep, matchStep, pickPairs, quizStep, startBoth, startDeck, startMatch, startQuiz, startTrace, traceStep, type DeckAction, type MatchAction, type Question, type QuizAction } from '../logic/functions';
import { pickRound } from '../logic/rounds';
import type { Action } from '../logic/session';
import { findLook, findView, frameOf, homeDir, homeMeshes, mainView, plainLook, practiceLook } from '../scene/looks';
import { useFiles, useStage } from '../scene/Viewer';
import { Button, Facing, Icon } from './bits';
import { findChoices, useFindInput } from './Practice';
import { Aside, End, Message, plainInput, RoundTop, Snapshot, useClock, useKeepFocus, useRoundStage, useSaving, Where } from './round';

interface RoundProps { data: Data; unit: Unit; parts: Part[]; ready: boolean; again: (parts?: Part[]) => void }

export function FunctionRound({ data, unit, mode, focus }: { data: Data; unit: Unit; mode: Mode; focus: string | null }) {
  const level = useStore((s) => s.settings.level), ready = useFiles(unit.files), first = focus ? data.part.get(focus) : undefined;
  const pick = useCallback((retry?: Part[]) => {
    const { stats } = useStore.getState(), pool = poolFor(data, unit, level, mode), lead = retry ?? (first && CARDS[first.id]?.clues ? [first] : []);
    if (mode === 'match') return pickPairs(pool, CARDS, stats, lead, Math.random, spareFor(data, unit, level)); // a match with one or two pairs would answer itself
    if (retry) return retry;
    const round = pickRound(pool, stats, mode); return lead.length ? [...lead, ...round.filter((p) => p !== lead[0])].slice(0, Math.max(7, round.length)) : round;
  }, [data, unit, level, mode, first]);
  const [round, setRound] = useState(() => ({ n: 0, parts: pick() }));
  const Kind = mode === 'cards' ? Flashcards : mode === 'quiz' ? QuizRound : mode === 'both' ? BothRound : mode === 'trace' ? TraceRound : MatchRound;
  return <Kind key={round.n} data={data} unit={unit} parts={round.parts} ready={ready} again={(parts) => setRound({ n: round.n + 1, parts: pick(parts) })} />;
}

/** Lights one structure and turns to it, or shows the whole unit when there is nothing to give away. */
function useLit(part: Part | null, data: Data, unit: Unit, ready: boolean, stop: boolean) {
  const stage = useStage((s) => s.stage), theme = useStore((s) => s.settings.theme);
  useEffect(() => { if (stage && ready && !stop) stage.paint(part ? practiceLook(part, unit) : plainLook(unit)); }, [stage, part, unit, ready, stop, theme]);
  useEffect(() => { if (stage && ready && !stop) { if (part) stage.view(mainView(part)); else stage.fit(homeMeshes(data.atlas, unit), homeDir(unit)); } }, [stage, part, data, unit, ready, stop]);
}
const onButton = (e: KeyboardEvent) => e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ');

// ---------- flashcards ----------
function Flashcards({ data, unit, parts, ready, again }: RoundProps) {
  const [s, send] = useReducer(deckStep, null, () => startDeck(parts)), clock = useClock(s.done), front = useStore((q) => q.settings.cardFront), set = useStore((q) => q.set);
  const part = s.parts[s.at]!, card = CARDS[part.id]!, also = alsoKnown(part), byName = front === 'name';
  useRoundStage(); useSaving(s, unit); useLit(byName || s.flipped ? part : null, data, unit, ready, s.done);
  const act = useCallback((a: 'flip' | 'know' | 'again') => send(a === 'flip' ? { do: 'flip' } : { do: 'mark', known: a === 'know', ms: clock.read() } satisfies DeckAction), [clock]);
  useEffect(() => {
    if (s.done) return;
    const key = (e: KeyboardEvent) => {
      if (onButton(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      const a = ({ ' ': 'flip', Enter: 'flip', ArrowUp: 'flip', ArrowDown: 'flip', ArrowLeft: 'again', ArrowRight: 'know' } as const)[e.key]; if (a) { e.preventDefault(); act(a); }
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [s.done, act]);
  if (s.done) return <End s={s} data={data} unit={unit} again={again} />;
  return (
    <>
      <RoundTop s={s} clock={clock} />
      <section className="side deck" aria-label="Flashcard">
        <button type="button" key={`${s.at}${s.flipped}`} className={`flash ${s.flipped ? 'back' : ''}`} onClick={() => act('flip')}>
          {!s.flipped && (byName ? <><strong>{part.name}</strong><span className="soft">What does it do?</span></> : <><span className="fact">{card.clues!.role.text}</span><span className="soft">Which structure is this?</span></>)}
          {s.flipped && <><strong>{part.name}</strong>{also.length > 0 && <span className="soft">Also called {also.join(' or ')}</span>}<b>What it does</b><span>{card.does}</span><b>Why it matters</b><span>{card.link}</span></>}
        </button>
        {s.flipped ? <div className="sort"><Button onClick={() => act('again')}><kbd>←</kbd>Still learning</Button><Button kind="main" onClick={() => act('know')}>Know it<kbd>→</kbd></Button></div>
          : <Button kind="main" className="wide" onClick={() => act('flip')}>Flip<kbd>Space</kbd></Button>}
        <Button kind="quiet" onClick={() => set({ cardFront: byName ? 'function' : 'name' })}>{byName ? 'Show the function first' : 'Show the name first'}</Button>
      </section>
      <div className="over"><Facing /></div>
    </>
  );
}

// ---------- function quiz ----------
function QuizRound({ data, unit, parts, ready, again }: RoundProps) {
  const level = useStore((q) => q.settings.level);
  const [s, send] = useReducer((q: ReturnType<typeof startQuiz>, a: QuizAction) => quizStep(q, a, data.judge), null, () => { const pool = poolFor(data, unit, level, 'quiz'), spare = spareFor(data, unit, level), { stats } = useStore.getState(); return startQuiz(parts.map((p) => ask(p, pool, CARDS, stats, Math.random, spare))); });
  const clock = useClock(s.done), q = s.questions[s.at]!, open = s.picked === null && !s.revealed, before = s.at > 0 ? s.parts[s.at - 1]! : null, { read } = clock;
  useRoundStage(); useSaving(s, unit); useLit(q.kind === 'what' || !open || s.lit ? q.part : null, data, unit, ready, s.done);
  useOptionKeys(!s.done && q.kind !== 'write', q, open, send, read);
  if (s.done) return <End s={s} data={data} unit={unit} again={again} />;
  const idle = !open ? 'Here is the answer.' : q.kind === 'what' ? 'What does this structure do?' : 'Which structure is this about?';
  return (
    <>
      <RoundTop s={s} clock={clock} />
      <section className="answer quiz" aria-label="Your answer">
        <div className="ask">
          <Message s={s} idle={idle} />
          <p className={q.kind === 'what' ? 'letters find' : 'clue'}>{q.kind === 'what' ? q.part.name : q.clue.text}</p>
          {q.kind === 'write' ? <WriteBox key={s.at} s={s} part={q.part} label="Name of the structure" send={send} read={read} /> : (
            <Options q={q} picked={s.picked} open={open} pick={(partId) => send({ do: 'pick', partId, ms: read() })} />
          )}
          {q.kind !== 'write' && <OpenOrNext open={open} send={send} read={read} />}
        </div>
        {before && <Aside title="Last answer"><Snapshot part={before} unit={unit} ready={ready} label={`Where the ${before.name} is`} /><p>{before.name}</p></Aside>}
      </section>
      <div className="over"><Facing /></div>
    </>
  );
}

interface Asking { send: (a: QuizAction) => void; read: () => number }
export function WriteBox({ s, part, label, send, read }: Asking & { s: { at: number; text: string; revealed: boolean; nudge: number }; part: Part; label: string }) {
  const ref = useKeepFocus(s.at), { name } = part;
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); send({ do: 'submit', ms: read() }); }
    else if (e.key === 'Tab' && !e.shiftKey && !s.revealed) { e.preventDefault(); send({ do: 'reveal' }); }
  };
  const back = (f: () => void) => () => { f(); ref.current?.focus({ preventScroll: true }); };
  return (
    <>
      {s.revealed && <p className="letters find">{name}</p>}
      <div className="entry">
        <input key={s.nudge} className={s.nudge ? 'shake' : ''} ref={ref} autoFocus {...plainInput} aria-label={label} placeholder="Type the name" value={s.text} onChange={(e) => send({ do: 'text', text: e.target.value, ms: read() })} onKeyDown={key} />
        <Button kind="main" onClick={back(() => send({ do: 'submit', ms: read() }))}>{s.revealed && !s.text ? 'Next' : 'Check'}<kbd>Enter</kbd></Button>
        <Button disabled={s.revealed} onClick={back(() => send({ do: 'reveal' }))}>Show answer<kbd>Tab</kbd></Button>
      </div>
    </>
  );
}

/** Number keys choose, Tab shows the answer, Enter goes on. */
export function useOptionKeys(on: boolean, q: Question, open: boolean, send: Asking['send'], read: Asking['read']) {
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => {
      if (onButton(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      const option = q.options[Number(e.key) - 1];
      if (option && open) { e.preventDefault(); send({ do: 'pick', partId: option.id, ms: read() }); }
      if (e.key === 'Enter' && !open) { e.preventDefault(); send({ do: 'next', ms: read() }); }
      if (e.key === 'Tab' && !e.shiftKey && open && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); send({ do: 'reveal' }); }
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [on, q, open, send, read]);
}
export function Options({ q, picked, open, pick }: { q: Question; picked: string | null; open: boolean; pick: (partId: string) => void }) {
  return (
    <div className="options">
      {q.options.map((p, i) => {
        const mark = open ? '' : p.id === q.part.id ? 'yes' : p.id === picked ? 'no' : 'rest';
        return <button key={p.id} type="button" className={`option ${mark}`} disabled={!open} onClick={(e) => { e.currentTarget.blur(); pick(p.id); }}>{mark === 'yes' ? <Icon name="check" /> : mark === 'no' ? <Icon name="cross" /> : <kbd>{i + 1}</kbd>}<span>{q.kind === 'what' ? CARDS[p.id]!.clues!.role.text : p.name}</span></button>;
      })}
    </div>
  );
}
export const OpenOrNext = ({ open, send, read }: Asking & { open: boolean }) => <div className="entry">{open ? <Button onClick={(e) => { e.currentTarget.blur(); send({ do: 'reveal' }); }}>Show answer<kbd>Tab</kbd></Button> : <Button kind="main" autoFocus onClick={() => send({ do: 'next', ms: read() })}>Next<kbd>Enter</kbd></Button>}</div>;

// ---------- put it together ----------
function BothRound({ data, unit, parts, ready, again }: RoundProps) {
  const level = useStore((q) => q.settings.level);
  const [s, send] = useReducer((q: ReturnType<typeof startBoth>, a: QuizAction) => bothStep(q, a, data.judge), null, () => { const pool = poolFor(data, unit, level, 'both'), spare = spareFor(data, unit, level); return startBoth(parts.map((p) => ask(p, pool, CARDS, {}, Math.random, spare, 'what'))); });
  const clock = useClock(s.done), q = s.questions[s.at]!, name = s.half === 'name', open = s.picked === null && !s.revealed, { read } = clock;
  useRoundStage(); useSaving(s, unit); useLit(q.part, data, unit, ready, s.done); useOptionKeys(!s.done && !name, q, open, send, read);
  if (s.done) return <End s={s} data={data} unit={unit} again={again} />;
  return (
    <>
      <RoundTop s={s} clock={clock} />
      <section className="answer quiz both" aria-label="Your answer">
        <div className="ask">
          <Message s={s} idle={name ? (s.revealed ? 'Type it once to fix it in memory, or press Enter to go on.' : 'What is the lit structure called?') : open ? 'Now its function.' : 'Here is the answer.'} />
          {name ? <WriteBox key={s.at} s={s} part={q.part} label="Name of the lit structure" send={send} read={read} /> : <>
            <p className="letters find">{q.part.name}<small>What does it do?</small></p>
            <Options q={q} picked={s.picked} open={open} pick={(partId) => send({ do: 'pick', partId, ms: read() })} />
            <OpenOrNext open={open} send={send} read={read} />
          </>}
        </div>
        <Where part={q.part} data={data} unit={unit} ready={ready} />
      </section>
      <div className="over"><Facing /></div>
    </>
  );
}

// ---------- track it down ----------
function TraceRound({ data, unit, parts, ready, again }: RoundProps) {
  const level = useStore((q) => q.settings.level), theme = useStore((q) => q.settings.theme);
  const [s, send] = useReducer((q: ReturnType<typeof startTrace>, a: Action | QuizAction) => traceStep(q, a, data.judge), null, () => { const pool = poolFor(data, unit, level, 'trace'), { stats } = useStore.getState(); return startTrace(parts.map((p) => ask(p, pool, CARDS, stats, Math.random, [], 'write'))); });
  const clock = useClock(s.done), { part, clue } = s.questions[s.at]!, place = s.half === 'place', { read } = clock, stage = useRoundStage(), [cursor, setCursor] = useState(-1), wide = place || s.clicked !== null; // after a wrong click the picture stays, so both places can be seen
  const choices = useMemo(() => findChoices(data, part, unit), [data, part, unit]), fits = useMemo(() => clue.fits.flatMap((id) => data.part.get(id) ?? []), [clue, data]);
  useSaving(s, unit); useEffect(() => setCursor(-1), [s.at]);
  useEffect(() => { if (stage && ready && !s.done) stage.paint(wide ? findLook(part, unit, { target: !place, wrong: s.clicked ? data.part.get(s.clicked) : null, cursor: place ? choices[cursor] : null }) : practiceLook(part, unit)); }, [stage, ready, theme, s.done, part, unit, wide, place, s.clicked, choices, cursor, data]);
  useEffect(() => { if (stage && ready && !s.done) stage.view(wide ? findView(part, frameOf(partsOf(data, unit))) : mainView(part)); }, [stage, ready, s.done, s.at, part, unit, wide, data]);
  useFindInput({ on: place && ready && !s.done, data, unit, target: part, reveal: false, choices, fits, cursor, setCursor, send, read });
  if (s.done) return <End s={s} data={data} unit={unit} again={again} />;
  const touch = matchMedia('(hover: none)').matches;
  return (
    <>
      <RoundTop s={s} clock={clock} />
      <section className="answer trace" aria-label="Your answer">
        <div className="ask">
          <Message s={s} idle={place ? `${touch ? 'Tap' : 'Click'} the part this describes.` : s.revealed ? 'Type it once to fix it in memory, or press Enter to go on.' : 'What is it called?'} />
          <p className="clue">{clue.text}</p>
          {place ? <div className="entry">
            <Button onClick={(e) => { e.currentTarget.blur(); send({ do: 'reveal' }); }}>Show me<kbd>Tab</kbd></Button>
            <p className="aside" aria-live="polite">{cursor >= 0 ? `Structure ${cursor + 1} of ${choices.length}. Press Enter to choose it.` : touch ? '' : 'Or use the arrow keys, then Enter.'}</p>
          </div> : <WriteBox key={s.at} s={s} part={part} label="Name of the lit structure" send={send} read={read} />}
        </div>
        {!place && <Where part={part} data={data} unit={unit} ready={ready} />}
      </section>
      <div className="over"><Facing /></div>
    </>
  );
}

// ---------- match ----------
function MatchRound({ data, unit, parts, ready, again }: RoundProps) {
  const [s, send] = useReducer(matchStep, null, () => startMatch(parts)), clock = useClock(s.done), last = s.gone.at(-1);
  useRoundStage(); useSaving(s, unit); useLit(data.part.get(s.name ?? last ?? '') ?? null, data, unit, ready, s.done);
  if (s.done) return <End s={s} data={data} unit={unit} again={again} />;
  const tile = (kind: MatchAction['do'], p: Part) => {
    const gone = s.gone.includes(p.id);
    return <li key={p.id}><button type="button" className="tile" aria-pressed={s[kind] === p.id} aria-disabled={gone} onClick={() => send({ do: kind, partId: p.id, ms: clock.read() })}>{gone && <Icon name="check" />}<span>{kind === 'name' ? p.name : CARDS[p.id]!.clues!.role.text}</span></button></li>;
  };
  return (
    <>
      <RoundTop s={s} clock={clock} />
      <section className="side match" aria-label="Match names and functions">
        <Message s={s} idle="Choose a name, then what it does." />
        <div key={s.nudge} className={`pairs ${s.nudge ? 'shake' : ''}`}>
          <ul aria-label="Names">{s.names.map((p) => tile('name', p))}</ul>
          <ul aria-label="Functions">{s.functions.map((p) => tile('fn', p))}</ul>
        </div>
      </section>
      <div className="over"><Facing /></div>
    </>
  );
}
