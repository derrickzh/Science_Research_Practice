// What the page can use when it runs on claude.ai: a private store, file saving and installing. All of it is absent on my own machine.
import type { Collection } from './sync';

interface Install { state(): Promise<'available' | 'installed' | 'unavailable'>; request(): Promise<string>; open?(): Promise<string> }
interface Desktop { install?: Install; app?: { dock: { setIcon(png: string): Promise<unknown> } } }
interface Known {
  db: { collection(path: string): Collection };
  user: { id(): Promise<string | null> };
  downloads: { save(f: { filename: string; data: string }): Promise<unknown> };
  desktop: Desktop;
}
declare global { interface Window { claude?: { use<K extends keyof Known>(name: K): Promise<Known[K] | null> } } }

const use = async <K extends keyof Known>(name: K): Promise<Known[K] | null> => { try { return (await window.claude?.use?.(name)) ?? null; } catch { return null; } };
export const hosted = () => typeof window.claude?.use === 'function';

export async function myCollection(): Promise<Collection | null> {
  const [db, user] = await Promise.all([use('db'), use('user')]), id = await user?.id().catch(() => null);
  return db && id ? db.collection(`data/users/${id}`) : null;
}
export async function saveFile(filename: string, data: string) {
  const downloads = await use('downloads');
  if (downloads) { await downloads.save({ filename, data }); return; }
  if (hosted()) throw new Error('This view cannot save files.');
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export async function installer(): Promise<Install | null> { const d = await use('desktop'); return d?.install && (await d.install.state().catch(() => 'unavailable')) === 'available' ? d.install : null; }

/** Gives the installed app its own icon: the same drawing as public/icon.svg, with the rounded corners a Mac icon needs. */
export async function setAppIcon() {
  const dock = (await use('desktop'))?.app?.dock; if (!dock) return;
  const img = new Image(); img.src = `${import.meta.env.BASE_URL}icon.svg`; await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = 512; c.getContext('2d')!.drawImage(img, 40, 40, 432, 432); await dock.setIcon(c.toDataURL('image/png'));
}
