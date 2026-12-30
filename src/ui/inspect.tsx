// What is this? Point at the model to read a name and what it does, click or tap to keep it open.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CARDS } from '../data/atlas';
import type { Part } from '../data/types';
import { useStage } from '../scene/Viewer';
import { Button, Icon } from './bits';

export interface Thing { id: string; name: string; does?: string; unsure?: boolean; meshes: string[] }
export const thingOf = (p: Part): Thing => ({ id: p.id, name: p.name, does: CARDS[p.id]?.does, unsure: CARDS[p.id]?.verified === false, meshes: p.meshes });

const SLACK = { mouse: 4, touch: 14 }, DRAG = { mouse: 6, touch: 10 }; // pixels: how near a miss still counts, and how far a press may slip and still be a click
interface Props { at: (mesh: string) => Thing | null; tap: (id: string | null, e: PointerEvent) => void; over?: (id: string | null) => void; pinned: string | null }
/** Reads the pointer on the canvas and shows a tip beside the mouse. A finger has no tip: a tap goes straight to what stays open, and a tap that hits nothing changes nothing. */
export function Pointer(props: Props) {
  const stage = useStage((s) => s.stage), [tip, setTip] = useState<{ thing: Thing; x: number; y: number } | null>(null), box = useRef<HTMLDivElement>(null), live = useRef(props);
  useEffect(() => { live.current = props; });
  useEffect(() => {
    if (!stage) return; const el = document.querySelector<HTMLCanvasElement>('.view canvas')!, fingers = new Set<number>(); let down: { x: number; y: number } | null = null, frame = 0;
    const kind = (e: PointerEvent) => (e.pointerType === 'mouse' ? 'mouse' : 'touch'), find = (e: PointerEvent) => { const id = stage.pickNear(e.clientX, e.clientY, SLACK[kind(e)]); return id ? live.current.at(id) : null; };
    const show = (thing: Thing | null, x = 0, y = 0) => { stage.setHover(thing?.meshes ?? []); el.style.cursor = thing ? 'pointer' : ''; setTip(thing && { thing, x, y }); live.current.over?.(thing?.id ?? null); };
    const clear = () => { cancelAnimationFrame(frame); show(null); };
    const press = (e: PointerEvent) => { fingers.add(e.pointerId); down = fingers.size === 1 && e.button === 0 ? { x: e.clientX, y: e.clientY } : null; clear(); }; // a second finger makes it a pinch
    const lift = (e: PointerEvent) => { const from = down; down = null; if (!from || Math.hypot(e.clientX - from.x, e.clientY - from.y) > DRAG[kind(e)]) return; const thing = find(e); if (thing || kind(e) === 'mouse') live.current.tap(thing?.id ?? null, e); };
    const gone = (e: PointerEvent) => { fingers.delete(e.pointerId); };
    const move = (e: PointerEvent) => { if (e.buttons || kind(e) === 'touch') return; cancelAnimationFrame(frame); frame = requestAnimationFrame(() => show(find(e), e.clientX, e.clientY)); };
    const on = [['pointerdown', press], ['pointerup', lift], ['pointermove', move], ['pointerleave', clear], ['wheel', clear]] as [string, (e: Event) => void][];
    for (const [k, f] of on) el.addEventListener(k, f, { passive: true }); addEventListener('pointerup', gone); addEventListener('pointercancel', gone);
    return () => { cancelAnimationFrame(frame); stage.setHover([]); el.style.cursor = ''; for (const [k, f] of on) el.removeEventListener(k, f); removeEventListener('pointerup', gone); removeEventListener('pointercancel', gone); };
  }, [stage]);
  const shown = tip && tip.thing.id !== props.pinned ? tip : null;
  useLayoutEffect(() => { // beside the pointer, on whichever side there is room
    const b = box.current; if (!b || !shown) return; const r = document.querySelector('.view')!.getBoundingClientRect(), { offsetWidth: w, offsetHeight: h } = b;
    b.style.left = `${shown.x + 18 + w > r.right - 8 ? Math.max(r.left + 8, shown.x - 14 - w) : shown.x + 18}px`; b.style.top = `${shown.y + 20 + h > r.bottom - 8 ? Math.max(r.top + 8, shown.y - 12 - h) : shown.y + 20}px`;
  }, [shown]);
  return shown && <div className="tip" ref={box} aria-hidden="true"><b>{shown.thing.name}</b>{shown.thing.unsure && <small>Unverified</small>}{shown.thing.does && <p>{shown.thing.does}</p>}</div>;
}
/** The part I clicked or tapped. It stays until I close it or choose another one. `side` keeps it away from what was clicked. */
export function Pin({ thing, side, close, children }: { thing: Thing; side: 'left' | 'right'; close: () => void; children?: React.ReactNode }) {
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target instanceof HTMLInputElement && e.target.type !== 'radio')) close(); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [close]);
  return (
    <article className={`card pin ${side}`} aria-labelledby="pin-title">
      <Button kind="quiet" icon="close" aria-label="Close" onClick={close} />
      <div role="status"><h2 id="pin-title">{thing.name}</h2>{thing.unsure && <p className="unverified"><Icon name="info" />Unverified: not yet checked against its source</p>}<p>{thing.does}</p></div>
      {children}
    </article>
  );
}
export const awayFrom = (e: PointerEvent): 'left' | 'right' => { const r = document.querySelector('.view')!.getBoundingClientRect(); return e.clientX < r.left + r.width / 2 ? 'right' : 'left'; };
export const Hint = () => <p className="facing hint"><span className="with-mouse">Point at a part to see what it does, click to keep it open</span><span className="with-finger">Tap a part to see what it does</span></p>;
