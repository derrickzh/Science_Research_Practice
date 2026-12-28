// Learn it: see where a part is and what it does, then name it from the lit place, with no letters to go by.
import { useCallback, useEffect, useReducer, useState } from 'react';
import { alsoKnown, CARDS, functionOf, poolFor, type Data } from '../data/atlas';
import { useStore } from '../data/store';
import type { Part, Unit } from '../data/types';
import { learnStep, startLearn, TRIES, type Learn, type LearnAction } from '../logic/learn';
import { pickRound } from '../logic/rounds';
import { practiceLook } from '../scene/looks';
import { partView } from '../scene/stage';
import { useFiles } from '../scene/Viewer';
import { Button, Facing } from './bits';
import { Does, End, Message, plainInput, RoundTop, useClock, useKeepFocus, useRoundStage, useSaving, Where } from './round';

export function LearnRound({ data, unit, focus }: { data: Data; unit: Unit; focus: string | null }) {
  const level = useStore((s) => s.settings.level), ready = useFiles(unit.files), first = focus ? data.part.get(focus) : undefined;
  const pick = useCallback(() => {
    const round = pickRound(poolFor(data, unit, level, 'learn'), useStore.getState().stats, 'learn');
    return first ? [first, ...round.filter((p) => p !== first)].slice(0, Math.max(7, round.length)) : round;
  }, [data, unit, level, first]);
  const [round, setRound] = useState(() => ({ n: 0, parts: pick() }));
  return <Round key={round.n} data={data} unit={unit} parts={round.parts} ready={ready} again={(parts) => setRound({ n: round.n + 1, parts: parts ?? pick() })} />;
}

function Round({ data, unit, parts, ready, again }: { data: Data; unit: Unit; parts: Part[]; ready: boolean; again: (parts?: Part[]) => void }) {
  const [s, send] = useReducer((q: Learn, a: LearnAction) => learnStep(q, a, data.judge), null, () => { const { stats } = useStore.getState(); return startLearn(parts, (p) => !!stats[p.id]?.learn); });
  const stage = useRoundStage(), theme = useStore((q) => q.settings.theme), clock = useClock(s.done), turn = s.seen.length, ref = useKeepFocus(turn), { part, shown } = s, meet = s.kind === 'meet';
  useSaving(s, unit);
  useEffect(() => { if (stage && ready && !s.done) stage.paint(practiceLook(part, unit)); }, [stage, ready, theme, part, unit, s.done]);
  useEffect(() => { if (stage && ready && !s.done) stage.view(partView(part.camera), turn > 1); }, [stage, ready, part, turn, s.done]);
  if (s.done) return <End s={s} data={data} unit={unit} again={again} />;

  const card = CARDS[part.id], also = alsoKnown(part), about = functionOf(part), told = meet || shown, full = card?.verified ? card : null;
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); send({ do: 'submit', ms: clock.read() }); }
    else if (e.key === 'Tab' && !e.shiftKey && !told) { e.preventDefault(); send({ do: 'reveal' }); }
  };
  const back = (f: () => void) => () => { f(); ref.current?.focus({ preventScroll: true }); };
  return (
    <>
      <RoundTop s={s} clock={clock} />
      <section className="answer learn" aria-label={meet ? 'A new part' : 'Your answer'}>
        <div className="ask">
          <Message s={s} idle={meet ? 'New. Look at where it sits and what shape it has.' : shown ? (!s.extra && (s.misses[part.id] ?? 0) >= TRIES ? 'This one is left for another round.' : 'This one comes back later in the round.') : 'What is the lit structure called?'} />
          {told && <p className="letters find">{part.name}{also.length > 0 && <small>Also called {also.join(' or ')}</small>}</p>}
          {told && full && <p className="about">{full.what}</p>}
          {about ? <Does text={about} /> : told && full ? <Does text={full.does} /> : null}
          <div className="entry">
            <input key={s.nudge} className={s.nudge ? 'shake' : ''} ref={ref} autoFocus {...plainInput} aria-label={told ? `Type ${part.name}, or press Enter to go on` : 'Name of the lit structure'} placeholder={told ? 'Type it once, if you like' : 'Type the name'} value={s.text} onChange={(e) => send({ do: 'text', text: e.target.value, ms: clock.read() })} onKeyDown={key} />
            <Button kind="main" onClick={back(() => send({ do: 'submit', ms: clock.read() }))}>{told && !s.text ? 'Next' : 'Check'}<kbd>Enter</kbd></Button>
            {!told && <Button onClick={back(() => send({ do: 'reveal' }))}>Show answer<kbd>Tab</kbd></Button>}
          </div>
        </div>
        <Where part={part} data={data} unit={unit} ready={ready} />
      </section>
      <div className="over"><Facing /></div>
    </>
  );
}
