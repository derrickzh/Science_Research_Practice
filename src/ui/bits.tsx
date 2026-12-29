import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { fromFile, toFile } from '../data/db';
import { installer, saveFile } from '../data/host';
import { useStage } from '../scene/Viewer';
import { useStore } from '../data/store';
import { LEVELS, type Level } from '../data/types';

const PATHS: Record<string, ReactNode> = {
  close: <path d="M5 5l10 10M15 5L5 15" />, back: <path d="M12 4l-6 6 6 6" />, check: <path d="M4 10.5l4 4 8-9" />, cross: <path d="M5 5l10 10M15 5L5 15" />, info: <path d="M10 2.8a7.2 7.2 0 1 0 0 14.4 7.2 7.2 0 0 0 0-14.4zM10 9.5v4M10 6.5v.01" />,
  reset: <path d="M4 10a6 6 0 1 0 2-4.5M4 3v3.5h3.5" />, pan: <path d="M10 3v14M3 10h14M8 5l2-2 2 2M8 15l2 2 2-2M5 8l-2 2 2 2M15 8l2 2-2 2" />, hide: <path d="M3 10s2.5-4.5 7-4.5S17 10 17 10s-2.5 4.5-7 4.5S3 10 3 10zM4 16L16 4" />,
  isolate: <path d="M4 7V4h3M13 4h3v3M16 13v3h-3M7 16H4v-3M10 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />, label: <path d="M4 5h12v7H9l-3 3v-3H4z" />, group: <path d="M7 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM14 9a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM7 13a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />,
  layers: <path d="M10 3l7 4-7 4-7-4zM3 11l7 4 7-4" />, all: <path d="M3 10s2.5-4.5 7-4.5S17 10 17 10s-2.5 4.5-7 4.5S3 10 3 10zM10 8.3a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z" />,
  sound: <path d="M4 8v4h2.5L10 15V5L6.5 8zM13 7.5a3.5 3.5 0 0 1 0 5M15 5.5a6.5 6.5 0 0 1 0 9" />, mute: <path d="M4 8v4h2.5L10 15V5L6.5 8zM13 8l4 4M17 8l-4 4" />, sun: <path d="M10 6.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM10 2v1.5M10 16.5V18M2 10h1.5M16.5 10H18M4.3 4.3l1 1M14.7 14.7l1 1M4.3 15.7l1-1M14.7 5.3l1-1" />,
  plus: <path d="M10 4v12M4 10h12" />, minus: <path d="M4 10h12" />, center: <path d="M3.5 7.5v-4h4M12.5 3.5h4v4M16.5 12.5v4h-4M7.5 16.5h-4v-4M10 9.4a.6.6 0 1 0 0 1.2.6.6 0 0 0 0-1.2z" />,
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
      <Progress />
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
function Progress() {
  const box = useRef<HTMLDialogElement>(null), file = useRef<HTMLInputElement>(null), { saving, everything, merge } = useStore(), [note, setNote] = useState(''), [install, setInstall] = useState<Awaited<ReturnType<typeof installer>>>(null);
  const open = () => { setNote(''); box.current!.showModal(); void installer().then(setInstall); };
  const save = () => { const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; saveFile(`neuroatlas-${day}.json`, toFile(everything())).then(() => setNote('Copy saved.'), () => setNote('The copy was not saved.')); };
  const load = async (f: File | undefined) => { if (!f) return; try { const n = merge(fromFile(await f.text())); setNote(n ? `Added ${n} ${n === 1 ? 'answer' : 'answers'} from the copy.` : 'Nothing new in that copy.'); } catch (e) { setNote((e as Error).message); } file.current!.value = ''; };
  return (
    <>
      <Button kind="quiet" icon="disk" aria-label="Saved progress" title="Saved progress" onClick={open} />
      <dialog ref={box} className="sheet" aria-labelledby="progress-title" onKeyDown={(e) => e.stopPropagation()} onClick={(e) => { if (e.target === box.current) box.current.close(); }}>
        <div>
          <h2 id="progress-title">Saved progress</h2>
          <p>{SAVED[saving]}</p>
          <p className="aside">You can also keep a copy in a file. Loading one adds to what is here and never removes anything.</p>
          <p className="row"><Button onClick={save}>Save a copy</Button><Button onClick={() => file.current!.click()}>Load a copy</Button></p>
          <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Copy to load" onChange={(e) => void load(e.target.files?.[0])} />
          {install && <p className="row"><Button onClick={() => install.request().then((r) => { if (r === 'installed') setInstall(null); }, () => setNote('Installing did not work.'))}>Install as an app</Button></p>}
          <p role="status">{note}</p>
          <Button kind="main" className="wide" onClick={() => box.current!.close()}>Done</Button>
        </div>
      </dialog>
    </>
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
export const Wordmark = () => <a className="wordmark" href="#/">NeuroAtlas</a>;

/** Says where the camera is, so a rotated brain never leaves me lost. */
export function Facing() {
  const stage = useStage((s) => s.stage), [text, setText] = useState('');
  useEffect(() => stage?.onFrame(() => setText(stage.facing())), [stage]);
  return <p className="facing">{text}</p>;
}
export const clockText = (ms: number) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
