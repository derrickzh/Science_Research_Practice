// Who made the 3D models, and under which license. Their licenses ask for this wherever the page can be opened by others.
import { useRef } from 'react';
import credits from '../../content/credits.json';
import { Button } from './bits';

export function Credits() {
  const box = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="link" onClick={() => box.current!.showModal()}>Credits for the 3D models</button>
      <dialog ref={box} className="sheet long" aria-labelledby="credits-title" onKeyDown={(e) => e.stopPropagation()} onClick={(e) => { if (e.target === box.current) box.current.close(); }}>
        <div>
          <h2 id="credits-title">Credits for the 3D models</h2>
          <p>NeuroAtlas is free and not for sale. Its models come from the open sources below. They were cut, moved, renamed and simplified for this app, and each stays under its own license.</p>
          <ul className="credits">{credits.map((c) => <li key={c.name}><a href={c.url} target="_blank" rel="noreferrer">{c.name}</a><p>{c.what}</p><p className="aside"><a href={c.terms} target="_blank" rel="noreferrer">{c.license}</a></p></li>)}</ul>
          <p className="aside">Names follow Terminologia Anatomica, by FIPAT. Each card names the source of its facts. This is a study aid, not medical advice.</p>
          <Button kind="main" className="wide" onClick={() => box.current!.close()}>Done</Button>
        </div>
      </dialog>
    </>
  );
}
