// Learn it: name the lit part from its place and shape, with no letters to go by. The name is only shown after a try. What it does has its own steps.
import { useCallback, useEffect, useReducer, useState } from 'react';
import { alsoKnown, poolFor, type Data } from '../data/atlas';
import { useStore } from '../data/store';
import type { Part, Unit } from '../data/types';
import { learnStep, startLearn, TRIES, type Learn, type LearnAction } from '../logic/learn';
import { pickRound } from '../logic/rounds';
import { practiceLook } from '../scene/looks';
import { partView } from '../scene/stage';
import { useFiles } from '../scene/Viewer';
import { Button, Facing } from './bits';
import { End, Message, plainInput, RoundTop, useClock, useKeepFocus, useRoundStage, useSaving, Where } from './round';

export function LearnRound({ data, unit, focus }: { data: Data; unit: Unit; focus: string | null }) {
  const level = useStore((s) => s.settings.level), ready = useFiles(unit.files), first = focus ? data.part.get(focus) : undefined;
  const pick = useCallback(() => {
    const round = pickRound(poolFor(data, unit, level, 'learn'), useStore.getState().stats, 'learn');
    if (!first) return round;
    const rest = round.filter((p) => p !== first).slice(0, Math.max(7, round.length) - 1); return [...rest.slice(0, 2), first, ...rest.slice(2)]; // its card was just open, so other parts come first
  }, [data, unit, level, first]);
  const [round, setRound] = useState(() => ({ n: 0, parts: pick() }));
  return <Round key={round.n} data={data} unit={unit} parts={round.parts} ready={ready} again={(parts) => setRound({ n: round.n + 1, parts: parts ?? pick() })} />;
}

function Round({ data, unit, parts, ready, again }: { data: Data; unit: Unit; parts: Part[]; ready: boolean; again: (parts?: Part[]) => void }) {
  const [s, send] = useReducer((q: Learn, a: LearnAction) => learnStep(q, a, data.judge), null, () => { const { stats } = useStore.getState(); return startLearn(parts, (p) => !!stats[p.id]?.learn); });
  const stage = useRoundStage(), theme = useStore((q) => q.settings.theme), clock = useClock(s.done), turn = s.seen.length, ref = useKeepFocus(turn), { part, shown } = s, isNew = s.kind === 'try';
  useSaving(s, unit);
  useEffect(() => { if (stage && ready && !s.done) stage.paint(practiceLook(part, unit)); }, [stage, ready, theme, part, unit, s.done]);
  useEffect(() => { if (stage && ready && !s.done) stage.view(partView(part.camera), turn > 1); }, [stage, ready, part, turn, s.done]);
  if (s.done) return <End s={s} data={data} unit={unit} again={again} />;

  const also = alsoKnown(part);
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); send({ do: 'submit', ms: clock.read() }); }
    else if (e.key === 'Tab' && !e.shiftKey && !shown) { e.preventDefault(); send({ do: 'reveal' }); }
  };
  const back = (f: () => void) => () => { f(); ref.current?.focus({ preventScroll: true }); };
  return (
    <>
      <RoundTop s={s} clock={clock} />
      <section className="answer learn" aria-label="Your answer">
        <div className="ask">
          <Message s={s} idle={shown ? (isNew ? 'Look at where it sits and what shape it has. You will be asked again soon.' : !s.extra && (s.misses[part.id] ?? 0) >= TRIES ? 'This one is left for another round.' : 'This one comes back later in the round.') : isNew ? 'New. What is the lit structure called? A first guess is free.' : 'What is the lit structure called?'} />
          {shown && <p className="letters find">{part.name}{also.length > 0 && <small>Also called {also.join(' or ')}</small>}</p>}
          <div className="entry">
            <input key={s.nudge} className={s.nudge ? 'shake' : ''} ref={ref} autoFocus {...plainInput} aria-label={shown ? `Type ${part.name}, or press Enter to go on` : 'Name of the lit structure'} placeholder={shown ? 'Type it once, if you like' : 'Type the name'} value={s.text} onChange={(e) => send({ do: 'text', text: e.target.value, ms: clock.read() })} onKeyDown={key} />
            <Button kind="main" onClick={back(() => send({ do: 'submit', ms: clock.read() }))}>{shown && !s.text ? 'Next' : 'Check'}<kbd>Enter</kbd></Button>
            {!shown && <Button onClick={back(() => send({ do: 'reveal' }))}>{isNew ? 'I don’t know yet' : 'Show answer'}<kbd>Tab</kbd></Button>}
          </div>
        </div>
        <Where part={part} data={data} unit={unit} ready={ready} />
      </section>
      <div className="over"><Facing /></div>
    </>
  );
}
