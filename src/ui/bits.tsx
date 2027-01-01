import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { fromFile, toFile } from '../data/db';
import { installer, saveFile } from '../data/host';
import { useStage } from '../scene/Viewer';
import { useStore } from '../data/store';
import { LEVELS, type Level } from '../data/types';
import { dayOf } from '../logic/days';

const PATHS: Record<string, ReactNode> = {
  close: <path d="M5 5l10 10M15 5L5 15" />, back: <path d="M12 4l-6 6 6 6" />, check: <path d="M4 10.5l4 4 8-9" />, cross: <path d="M5 5l10 10M15 5L5 15" />, info: <path d="M10 2.8a7.2 7.2 0 1 0 0 14.4 7.2 7.2 0 0 0 0-14.4zM10 9.5v4M10 6.5v.01" />,
  reset: <path d="M4 10a6 6 0 1 0 2-4.5M4 3v3.5h3.5" />, pan: <path d="M10 3v14M3 10h14M8 5l2-2 2 2M8 15l2 2 2-2M5 8l-2 2 2 2M15 8l2 2-2 2" />, hide: <path d="M3 10s2.5-4.5 7-4.5S17 10 17 10s-2.5 4.5-7 4.5S3 10 3 10zM4 16L16 4" />,
  isolate: <path d="M4 7V4h3M13 4h3v3M16 13v3h-3M7 16H4v-3M10 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />, label: <path d="M4 5h12v7H9l-3 3v-3H4z" />, group: <path d="M7 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM14 9a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM7 13a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />,
  layers: <path d="M10 3l7 4-7 4-7-4zM3 11l7 4 7-4" />, all: <path d="M3 10s2.5-4.5 7-4.5S17 10 17 10s-2.5 4.5-7 4.5S3 10 3 10zM10 8.3a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z" />,
  sound: <path d="M4 8v4h2.5L10 15V5L6.5 8zM13 7.5a3.5 3.5 0 0 1 0 5M15 5.5a6.5 6.5 0 0 1 0 9" />, mute: <path d="M4 8v4h2.5L10 15V5L6.5 8zM13 8l4 4M17 8l-4 4" />, sun: <path d="M10 6.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM10 2v1.5M10 16.5V18M2 10h1.5M16.5 10H18M4.3 4.3l1 1M14.7 14.7l1 1M4.3 15.7l1-1M14.7 5.3l1-1" />,
  plus: <path d="M10 4v12M4 10h12" />, minus: <path d="M4 10h12" />, center: <path d="M3.5 7.5v-4h4M12.5 3.5h4v4M16.5 12.5v4h-4M7.5 16.5h-4v-4M10 9.4a.6.6 0 1 0 0 1.2.6.6 0 0 0 0-1.2z" />,
  gear: <path d="M10 7.3a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4zM10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />, star: <path d="M10 2.8l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 8.1l5-.7z" />, snow: <path d="M10 2.5v15M3.5 6.2l13 7.6M16.5 6.2l-13 7.6M8 3.8l2 1.8 2-1.8M8 16.2l2-1.8 2 1.8" />,
  chevron: <path d="M7.5 5l5 5-5 5" />,
  disk: <path d="M4 4h9l3 3v9H4zM7 4v4h5V4M7 16v-4h6v4" />,
  moon: <path d="M15.5 12.5A6.5 6.5 0 0 1 7.5 4.5a6.5 6.5 0 1 0 8 8z" />, list: <path d="M4 5.5h12M4 10h12M4 14.5h8" />,
};
export const Icon = ({ name }: { name: string }) => <svg className="icon" viewBox="0 0 20 20" aria-hidden="true">{PATHS[name]}</svg>;

export function Button({ kind = 'plain', icon, children, className = '', ...rest }: { kind?: 'main' | 'plain' | 'quiet'; icon?: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`btn ${kind} ${className}`} {...rest}>{icon && <Icon name={icon} />}{children}</button>;
}
export const go = (hash: string) => { location.hash = hash; };

export function TopControls() {
  const { theme, muted } = useStore((s) => s.settings), set = useStore((s) => s.set);
  return (
    <div className="controls">
      <Button kind="quiet" icon="gear" aria-label="Settings" title="Settings" onClick={() => go('/settings')} />
      <Button kind="quiet" icon={muted ? 'mute' : 'sound'} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} title={muted ? 'Turn sound on' : 'Turn sound off'} onClick={() => set({ muted: !muted })} />
      <Button kind="quiet" icon={theme === 'dark' ? 'sun' : 'moon'} aria-label={`Use the ${theme === 'dark' ? 'light' : 'dark'} look`} title={`Use the ${theme === 'dark' ? 'light' : 'dark'} look`} onClick={() => set({ theme: theme === 'dark' ? 'light' : 'dark' })} />
    </div>
  );
}
const SAVED = {
  local: 'Your progress is saved in this browser only.', connecting: 'Your progress is saved on this device. Connecting to your Claude account…',
  synced: 'Your progress is saved to your Claude account, so your Mac and iPhone stay in step.', waiting: 'Your progress is saved on this device. It will reach your other devices when the connection is back.',
};
/** Where my progress lives, a copy of it in a file, and installing the app where Claude offers that. */
export function Saved() {
  const file = useRef<HTMLInputElement>(null), { saving, everything, merge } = useStore(), [note, setNote] = useState(''), [install, setInstall] = useState<Awaited<ReturnType<typeof installer>>>(null);
  useEffect(() => { void installer().then(setInstall); }, []);
  const save = () => { saveFile(`neuroatlas-${dayOf(Date.now())}.json`, toFile(everything())).then(() => setNote('Copy saved.'), () => setNote('The copy was not saved.')); };
  const load = async (f: File | undefined) => { if (!f) return; try { const n = merge(fromFile(await f.text())); setNote(n ? `Added ${n} ${n === 1 ? 'answer' : 'answers'} from the copy.` : 'Nothing new in that copy.'); } catch (e) { setNote((e as Error).message); } file.current!.value = ''; };
  return (
    <section className="field" aria-labelledby="saved-title">
      <h2 id="saved-title">Saved progress</h2>
      <p>{SAVED[saving]}</p>
      <p className="aside">You can also keep a copy in a file. Loading one adds to what is here and never removes anything.</p>
      <p className="row"><Button onClick={save}>Save a copy</Button><Button onClick={() => file.current!.click()}>Load a copy</Button></p>
      <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Copy to load" onChange={(e) => void load(e.target.files?.[0])} />
      {install && <p className="row"><Button onClick={() => install.request().then((r) => { if (r === 'installed') setInstall(null); }, () => setNote('Installing did not work.'))}>Install as an app</Button></p>}
      <p role="status">{note}</p>
    </section>
  );
}
/** Basics, Detailed or Advanced. Each one includes the ones before it. */
export function Levels({ count }: { count: (l: Level) => string }) {
  const level = useStore((s) => s.settings.level), set = useStore((s) => s.set);
  return (
    <fieldset className="levels">
      <legend>Level</legend>
      {LEVELS.map((l) => (
        <label key={l.id} className={l.id === level ? 'on' : ''}>
          <input type="radio" name="level" checked={l.id === level} onChange={() => set({ level: l.id })} />
          <b>{l.name}</b><span>{count(l.id)}</span>
        </label>
      ))}
    </fieldset>
  );
}
/** Shown on the front page where Claude can make this an app of its own: in the Claude desktop app, until it is installed. */
export function InstallBar() {
  const [install, setInstall] = useState<Awaited<ReturnType<typeof installer>>>(null), [note, setNote] = useState('');
  useEffect(() => { void installer().then(setInstall); }, []);
  if (!install && !note) return null;
  const add = () => install!.request().then((r) => { if (r === 'installed') { setInstall(null); setNote('NeuroAtlas is now in your Applications.'); } else if (r !== 'cancelled') setNote('Installing did not work. Try “Install as app” in the menu at the top of this page.'); }, () => setNote('Installing did not work.'));
  return <div className="install">{install && <><p>Give NeuroAtlas its own window and Dock icon.</p><Button onClick={add}>Install as an app</Button></>}{note && <p role="status">{note}</p>}</div>;
}
export const Wordmark = () => <a className="wordmark" href="#/welcome" title="Front page">NeuroAtlas</a>;

/** Says where the camera is, so a rotated brain never leaves me lost. */
export function Facing() {
  const stage = useStage((s) => s.stage), [text, setText] = useState('');
  useEffect(() => stage?.onFrame(() => setText(stage.facing())), [stage]);
  return <p className="facing">{text}</p>;
}
export const clockText = (ms: number) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** A share of something, drawn as a ring around its number. */
export function Ring({ value, size = 48, label, children }: { value: number; size?: number; label: string; children?: ReactNode }) {
  const r = 20 - 2.5, c = 2 * Math.PI * r, share = Math.max(0, Math.min(1, value));
  return <span className="ring" role="img" aria-label={label} style={{ width: size, height: size }}><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r={r} /><circle cx="20" cy="20" r={r} className="part" strokeDasharray={`${share * c} ${c}`} visibility={share ? 'visible' : 'hidden'} /></svg><span aria-hidden="true">{children}</span></span>;
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
