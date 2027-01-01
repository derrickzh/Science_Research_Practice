// The home screens: Today, all units, and my progress, beside a light model of the whole nervous system.
import { useEffect, useState, type ReactNode } from 'react';
import { partsOf, poolFor, type Data } from '../data/atlas';
import { inWords, minutesText, nextUp, useProgress, type Progress } from '../data/progress';
import { useStore } from '../data/store';
import { LEVELS, MODES, type Part, type Unit } from '../data/types';
import { achievements } from '../logic/mastery';
import { addDays, daysTo, weekOf } from '../logic/days';
import { passedIn } from '../logic/rounds';
import { setGoal } from '../logic/streak';
import { Body } from './Body';
import { BrainFill } from './BrainFill';
import { Button, go, Icon, InstallBar, Levels, plural, Ring, TopControls, Wordmark } from './bits';
import { Credits } from './credits';
import { Found, SearchBox, useSearch } from './search';

export type Tab = 'today' | 'units' | 'progress';
const TABS: { id: Tab; name: string; to: string }[] = [{ id: 'today', name: 'Today', to: '#/' }, { id: 'units', name: 'Units', to: '#/units' }, { id: 'progress', name: 'Progress', to: '#/progress' }];

export function Home({ data, tab }: { data: Data; tab: Tab }) {
  const progress = useProgress(data), [row, setRow] = useState<string | null>(null), [marked, setMarked] = useState<string | null>(null);
  return (
    <>
      <header className="top"><Wordmark /><TopControls /></header>
      <section key={tab} className="side unit home" aria-labelledby="home-title">
        <nav className="tabs" aria-label="Home">{TABS.map((t) => <a key={t.id} href={t.to} aria-current={t.id === tab ? 'page' : undefined}>{t.name}</a>)}</nav>
        <h1 id="home-title" className="sr">{TABS.find((t) => t.id === tab)!.name}</h1>
        {tab === 'today' && <Today data={data} p={progress} />}
        {tab === 'units' && <Units data={data} p={progress} on={row ?? marked} point={setRow} />}
        {tab === 'progress' && <MyProgress data={data} p={progress} />}
      </section>
      <Body row={tab === 'units' ? row : null} mark={setMarked} />
    </>
  );
}

// ---------- today ----------
const modeName = (id: string) => MODES.find((m) => m.id === id)!.name;
function Today({ data, p }: { data: Data; p: Progress }) {
  const up = nextUp(p), minutes = Math.floor(p.spent / 60_000), met = p.left === 0, n = p.streak.now;
  return (
    <>
      <section className="now" aria-label="Today">
        <Ring value={p.spent / (p.goal * 60_000)} size={92} label={`${minutes} of ${p.goal} minutes today`}>{met ? <Icon name="check" /> : <><b>{minutes}</b><small>of {p.goal} min</small></>}</Ring>
        <div>
          <p className="big">{met ? 'Today’s goal is reached' : minutes ? `${p.goal - minutes} minutes to go` : `${p.goal} minutes today`}</p>
          <p className="aside">{!n ? `${plural(p.goal, 'minute')} or the Daily 10 starts a streak.` : `${n}-day streak. ${p.streak.freezeLeft ? 'One missed day this week is covered.' : 'This week’s freeze is used.'}`}</p>
        </div>
      </section>
      <section className="start" aria-label="Best next thing">
        <Button kind="main" className="wide" onClick={() => go(up.to)}>{met ? 'Keep going' : minutes ? 'Continue' : 'Start'}: {up.text}</Button>
        <p className="aside">{up.line}</p>
      </section>
      <DailyRow data={data} p={p} />
      <Plan p={p} />
      <BrainFill data={data} passes={p.passes} parts={p.parts} />
      <Credits />
    </>
  );
}
function DailyRow({ data, p }: { data: Data; p: Progress }) {
  const { log, settings } = useStore(), done = p.dailyToday, had = log.filter((a) => a.from === 'daily' && a.day === p.today).length, kept = settings.daily?.day === p.today ? settings.daily.asked : null;
  const units = kept && [...new Set(kept.map((q) => data.unit.get(data.part.get(q.partId)?.unit ?? '')?.title).filter(Boolean))];
  return (
    <section className="line" aria-labelledby="daily-title">
      <div><h2 id="daily-title">Daily 10</h2><p className="aside">{done ? `${done.clean} of ${done.total} right today. New questions come tomorrow.` : had ? `${had} of 10 answered` : units?.length ? units.join(', ') : 'Ten mixed questions, the same ones all day.'}</p></div>
      <Button onClick={() => go('/daily')} aria-label={done ? 'Repeat the Daily 10' : had ? 'Continue the Daily 10' : 'Start the Daily 10'}>{done ? 'Repeat' : had ? 'Continue' : 'Start'}</Button>
    </section>
  );
}
function Plan({ p }: { p: Progress }) {
  const { ahead, open, percent, today } = p, { settings, set } = useStore(), t = ahead.target, pace = Math.round(ahead.pace), level = LEVELS.find((l) => l.id === settings.level)!.name;
  const when = t && (daysTo(today, t.day) === 0 ? 'today' : `${inWords(t.day, today)}, ${plural(daysTo(today, t.day), 'day')} away`);
  let note: ReactNode = null, warn = false;
  if (t?.past) { warn = true; note = <>Your target date has passed. <a href="#/settings">Choose a new one</a>.</>; }
  else if (t && !open.length) note = <>You are ready for {inWords(t.day, today)}. What is left is review.</>;
  else if (t?.reviewing) { note = <>Your date is {when}. These days are for review, so new parts wait. {plural(open.length, 'step')} will stay open.</>; }
  else if (t && !t.enough) { warn = true; note = t.needed ? <>{plural(p.goal, 'minute')} a day is not enough for {when}. You would need about {t.needed} minutes a day.</> : <>{when![0]!.toUpperCase() + when!.slice(1)} is too soon for this plan, whatever the minutes. Choose fewer units or a lower level in <a href="#/settings">Settings</a>.</>; }
  else if (t) note = <>On course for {when}. {t.reviewFrom < t.day && `From ${inWords(t.reviewFrom, today)} on it is all review.`}</>;
  return (
    <section className="plan" aria-labelledby="plan-title">
      <h2 id="plan-title">Your plan<span className="count">{level}, {percent}% done</span></h2>
      <div className="bar" role="progressbar" aria-label="Plan complete" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><i style={{ width: `${percent}%` }} /></div>
      {open.length > 0 && !t?.reviewing && <p className="finish">{ahead.finish ? `${ahead.byGoal ? `At ${pace} minutes a day` : `At your pace, ${pace} minutes a day`}, you finish ${daysTo(today, ahead.finish) < 2 ? '' : 'around '}${inWords(ahead.finish, today)}.` : 'At this pace the plan takes years. More minutes or a lower level would help.'}</p>}
      {note && <div className={warn ? 'target warn' : 'target'}>{warn && <Icon name="info" />}<p>{note}</p>{warn && t?.needed && !t.past && <Button onClick={() => set({ goals: setGoal(settings.goals, today, t.needed!) })}>Use {t.needed} minutes a day</Button>}</div>}
      {open.length ? <ol className="next-steps" aria-label="Next steps">{open.slice(0, 5).map((s) => <li key={`${s.unit.id}${s.mode}`}><a href={`#/practice/${s.unit.id}/${s.mode}`}><b>{modeName(s.mode)}</b><span>{s.unit.title}</span><small>{s.left < s.total ? `${s.left} left` : plural(s.total, 'part')}, {minutesText(s.ms)}</small></a></li>)}</ol>
        : <p>Every step is done. Reviews and the Daily 10 keep it fresh. {settings.level < 3 && <>There is more at a <a href="#/settings">higher level</a>.</>}</p>}
    </section>
  );
}

// ---------- units ----------
function Units({ data, p, on, point }: { data: Data; p: Progress; on: string | null; point: (unit: string | null) => void }) {
  const { settings: { level }, stats } = useStore(), search = useSearch(data), visit = (q: Part) => go(`/explore/${q.unit}/${q.id}`);
  useEffect(() => () => point(null), [point]);
  const line = (u: Unit) => {
    const t = p.of(u), steps = MODES.map((m) => ({ m, all: poolFor(data, u, level, m.id) })), done = steps.reduce((n, s) => n + passedIn(s.all, stats, s.m.id), 0), total = steps.reduce((n, s) => n + s.all.length, 0), state = t.mastered === t.total ? 'Mastered' : t.started ? 'Started' : 'Not started';
    return (
      <li key={u.id}>
        <a href={`#/unit/${u.id}`} className={u.id === on ? 'on' : ''} onPointerEnter={() => point(u.id)} onPointerLeave={() => point(null)} onFocus={() => point(u.id)} onBlur={() => point(null)}>
          <Ring value={t.mastered / t.total} size={40} label={`${t.mastered} of ${plural(t.total, 'part')} mastered`}>{t.mastered === t.total ? <Icon name="check" /> : t.mastered || ''}</Ring>
          <b>{u.title}</b><span>{t.started ? `${t.learned} of ${t.total} parts learned, ${t.mastered} mastered` : `${plural(t.total, 'part')}, not started`}</span>
          <i className="bar" role="progressbar" aria-label={`${u.title}: ${state}, work done`} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}><i style={{ width: `${(100 * done) / total}%` }} /></i>
        </a>
      </li>
    );
  };
  return (
    <>
      <SearchBox search={search} pick={visit} />
      {search.active ? <div className="tree-list"><Found search={search} data={data} pick={visit} /></div> : <>
        <InstallBar />
        <Levels count={(l) => `${data.atlas.parts.filter((q) => q.level <= l).length} parts`} />
        <p className="aside">A part is learned when you name it in Test it, and mastered when you do so on two different days.</p>
        <ol className="units">{data.atlas.units.filter((u) => partsOf(data, u).length).map(line)}</ol>
      </>}
    </>
  );
}

// ---------- progress ----------
const WEEKS = 6, KINDS = { done: 'goal reached or Daily 10 done', frozen: 'missed, covered by the freeze', missed: 'missed', open: 'today, still open' } as const;
function MyProgress({ data, p }: { data: Data; p: Progress }) {
  const { log, rounds } = useStore(), { streak, today } = p, first = addDays(weekOf(today), -7 * (WEEKS - 1)), won = achievements(log, rounds, data.atlas.units, data.atlas.parts), mastered = p.parts.filter((q) => (p.passes.get(q.id)?.length ?? 0) > 1).length, full = won.filter((a) => a.have >= a.need).length;
  return (
    <>
      <dl className="facts">
        <div><dt>Streak</dt><dd>{plural(streak.now, 'day')}</dd></div><div><dt>Longest streak</dt><dd>{plural(streak.best, 'day')}</dd></div>
        <div><dt>XP</dt><dd>{p.xp.toLocaleString('en-US')}{p.xpToday > 0 && <small> +{p.xpToday} today</small>}</dd></div><div><dt>Mastered</dt><dd>{mastered} of {p.parts.length}</dd></div>
      </dl>
      <section aria-labelledby="cal-title">
        <h2 id="cal-title">Last {WEEKS} weeks</h2>
        <div className="calendar">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <b key={d} aria-hidden="true">{d}</b>)}
          {Array.from({ length: WEEKS * 7 }, (_, i) => addDays(first, i)).map((d) => { const kind = streak.days.get(d), n = Number(d.slice(8)); return <span key={d} className={`${d > today ? 'later' : kind === 'missed' ? 'skipped' : kind ?? 'before'} ${d === today ? 'today' : ''}`} role="img" aria-label={`${d === today ? 'Today' : inWords(d, '1970-01-01')}${kind ? `: ${KINDS[kind]}` : ''}`}>{kind === 'done' ? <Icon name="check" /> : kind === 'frozen' ? <Icon name="snow" /> : n}</span>; })}
        </div>
        <p className="aside legend-line"><span><Icon name="check" />Goal reached or Daily 10 done</span><span><Icon name="snow" />Covered by the weekly freeze</span></p>
      </section>
      <section aria-labelledby="won-title">
        <h2 id="won-title">Achievements<span className="count">{full} of {won.length}</span></h2>
        <ul className="trophies">{won.map((a) => { const got = a.have >= a.need; return <li key={a.id} className={got ? 'got' : ''}><Icon name={got ? 'star' : 'minus'} /><b>{a.name}</b><p>{a.line}</p>{got ? <small>Done</small> : <small>{a.have} of {a.need}</small>}</li>; })}</ul>
      </section>
    </>
  );
}
