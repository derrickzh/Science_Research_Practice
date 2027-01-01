// The light model of the whole nervous system beside the home screens. Point at a piece to read what it does, click to open its unit.
import { useCallback, useEffect, useState } from 'react';
import body from '../../content/body.json';
import { useStore } from '../data/store';
import { BODY, bodyLook } from '../scene/looks';
import { useFiles, useStage } from '../scene/Viewer';
import { Button, go } from './bits';
import { awayFrom, Hint, Pin, Pointer, type Thing } from './inspect';

const BODY_FILE = ['overview'], FRAME = BODY.map((b) => b.mesh);
/** The big pieces of the body model, each with its unit, and what it does (content/body.json). */
const PIECES: Thing[] = Object.entries(body).map(([id, { name, does }]) => ({ id, name, does, meshes: BODY.filter((b) => b.unit === id).map((b) => b.mesh) })), pieceOf = (mesh: string) => PIECES.find((t) => t.meshes.includes(mesh)) ?? null;

/** `row`: the unit pointed at in a list. `mark` hears which unit is pointed at on the model. */
export function Body({ row, mark }: { row: string | null; mark: (unit: string | null) => void }) {
  const theme = useStore((s) => s.settings.theme), stage = useStage((s) => s.stage), loaded = useFiles(BODY_FILE), [over, setOver] = useState<string | null>(null), [pin, setPin] = useState<{ id: string; side: 'left' | 'right' } | null>(null), on = row ?? pin?.id ?? over;
  const shown = BODY.some((b) => b.unit === on) ? on : null, close = useCallback(() => setPin(null), []), pinned = pin && PIECES.find((t) => t.id === pin.id)!;
  useEffect(() => mark(row ? null : pin?.id ?? over), [mark, row, pin, over]);
  useEffect(() => { if (stage) { stage.spread(0); stage.setTool('rotate'); stage.inset(0, 0); } }, [stage]);
  useEffect(() => { stage?.paint(bodyLook(theme, shown)); }, [stage, theme, shown]);
  useEffect(() => { if (stage && loaded) stage.fit(FRAME, [0.45, 0.1, 1], true, 0.94); }, [stage, loaded]);
  return (
    <>
      <div className="over">{!pin && <Hint />}</div>
      {pin && pinned && <Pin thing={pinned} side={pin.side} close={close}><Button kind="main" onClick={() => go(`/unit/${pin.id}`)}>Open the unit</Button></Pin>}
      <Pointer at={pieceOf} pinned={pin?.id ?? null} over={setOver} tap={(id, e) => setPin(id ? { id, side: awayFrom(e) } : null)} />
    </>
  );
}
