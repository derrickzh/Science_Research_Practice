// The choices behind the study plan. The same questions make up the first-run setup and the Settings screen. Each one takes effect at once.
import { useState } from 'react';
import type { Data } from '../data/atlas';
import { useStore } from '../data/store';
import { dayOf, isDay } from '../logic/days';
import { goalOn, setGoal } from '../logic/streak';
import { Body } from './Body';
import { Button, go, Levels, Saved, TopControls, Wordmark } from './bits';
import { Credits } from './credits';

const MINUTES = [5, 10, 15, 20], nothing = () => {};

function Questions({ data }: { data: Data }) {
  const { settings: { goals, focus, only, target }, set } = useStore(), today = dayOf(Date.now()), goal = goalOn(goals, today), [custom, setCustom] = useState(!MINUTES.includes(goal)), [typed, setTyped] = useState(String(goal));
  const pick = (m: number) => set({ goals: setGoal(goals, today, m) }), flip = (id: string) => { const next = focus.includes(id) ? focus.filter((f) => f !== id) : [...focus, id]; set({ focus: next, ...(next.length ? {} : { only: false }) }); };
  return (
    <>
      <fieldset className="field">
        <legend>Minutes a day</legend>
        <div className="choices">
          {MINUTES.map((m) => <label key={m}><input type="radio" name="minutes" checked={!custom && goal === m} onChange={() => { setCustom(false); setTyped(String(m)); pick(m); }} /><span>{m}</span></label>)}
          <label><input type="radio" name="minutes" checked={custom} onChange={() => setCustom(true)} /><span>Other</span></label>
        </div>
        {custom && <label className="other">Minutes<input type="number" inputMode="numeric" min={1} max={240} value={typed} onChange={(e) => { setTyped(e.target.value); const n = Math.round(Number(e.target.value)); if (n >= 1 && n <= 240) pick(n); }} /></label>}
      </fieldset>
      <div className="field"><Levels count={(l) => `${data.atlas.parts.filter((p) => p.level <= l).length} parts`} /></div>
      <fieldset className="field">
        <legend>Units that matter most</legend>
        <p className="aside">These come first in your plan, in the order you choose them. Leave all of them open to start at the top.</p>
        <div className="picks">{data.atlas.units.map((u) => { const n = focus.indexOf(u.id) + 1; return <label key={u.id}><input type="checkbox" checked={n > 0} onChange={() => flip(u.id)} /><span>{u.title}{n > 0 && <b> {n}</b>}</span></label>; })}</div>
        {focus.length > 0 && <label className="check"><input type="checkbox" checked={only} onChange={() => set({ only: !only })} />Leave the other units out of the plan</label>}
      </fieldset>
      <div className="field">
        <label className="date"><span>Exam or target date, if you have one</span><input type="date" min={today} value={target ?? ''} onChange={(e) => set({ target: isDay(e.target.value) ? e.target.value : null })} /></label>
        {target && <Button kind="quiet" onClick={() => set({ target: null })}>Remove the date</Button>}
      </div>
    </>
  );
}

export function Setup({ data }: { data: Data }) {
  const { settings: { setup, goals }, set } = useStore(), done = () => { const today = dayOf(Date.now()); set({ setup: true, goals: setGoal(goals, today, goalOn(goals, today)) }); go('/'); };
  return (
    <>
      <header className="top"><Wordmark /><TopControls /></header>
      <section className="side unit form" aria-labelledby="setup-title">
        <h1 id="setup-title">Set up your plan</h1>
        <p className="aside">Four questions, under a minute. You can change all of it later in Settings without losing progress.</p>
        <Questions data={data} />
        <div className="finish-row"><Button kind="main" onClick={done}>{setup ? 'Done' : 'Start learning'}</Button>{!setup && <Button kind="quiet" onClick={done}>Skip</Button>}</div>
      </section>
      <Body row={null} mark={nothing} />
    </>
  );
}
export function SettingsScreen({ data }: { data: Data }) {
  return (
    <>
      <header className="top"><Wordmark /><nav className="crumbs" aria-label="Where this is"><a className="stay" href="#/">Today</a><b aria-current="page">Settings</b></nav><TopControls /></header>
      <section className="side unit form" aria-labelledby="settings-title">
        <h1 id="settings-title">Settings</h1>
        <p className="aside">Changes count from today. Your progress stays as it is. Only time spent on questions counts toward the minutes, and the clock stops after 60 seconds without input.</p>
        <Questions data={data} />
        <Saved />
        <div className="field"><Credits /></div>
      </section>
      <Body row={null} mark={nothing} />
    </>
  );
}
