import { useEffect, useState, useSyncExternalStore } from 'react';
import { loadAtlas, type Data } from './data/atlas';
import { useStore } from './data/store';
import { MODES } from './data/types';
import { useStage, Viewer } from './scene/Viewer';
import { Explore } from './ui/Explore';
import { Home } from './ui/Home';
import { FunctionRound } from './ui/Functions';
import { LearnRound } from './ui/LearnRound';
import { Practice } from './ui/Practice';
import { UnitScreen } from './ui/UnitScreen';

const subscribe = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
const useRoute = () => useSyncExternalStore(subscribe, () => location.hash.slice(1)).split('/').filter(Boolean);
const loading = loadAtlas(); // starts before the first paint

export function App() {
  const [data, setData] = useState<Data | null>(null), [error, setError] = useState(''), route = useRoute();
  const { ready, open, problem, settings } = useStore(), failed = useStage((s) => s.failed);
  useEffect(() => { void open(); loading.then(setData, () => setError('The anatomy data could not be loaded. Run “npm run assets” to build it, then reload.')); }, [open]);
  useEffect(() => { document.documentElement.dataset.look = settings.theme; document.querySelector('meta[name=theme-color]')?.setAttribute('content', settings.theme === 'dark' ? '#0e1217' : '#eceff3'); }, [settings.theme]);
  if (error) return <p className="empty" role="alert">{error}</p>;
  if (!data) return <p className="empty">Loading the brain…</p>;
  // #/  ·  #/unit/<unit>  ·  #/explore/<unit>/<part>  ·  #/practice/<unit>/<step>/<part>
  const unit = data.unit.get(route[1] ?? ''), screen = unit && ['unit', 'explore', 'practice'].includes(route[0]!) ? route[0]! : 'home';
  const mode = MODES.find((m) => m.id === route[2]) ?? MODES[0]!, Round = mode.about === 'function' ? FunctionRound : mode.id === 'learn' ? LearnRound : Practice;
  return (
    <main className="app" data-screen={screen}>
      <Viewer meshes={data.atlas.meshes} label={`3D model: ${unit?.title ?? 'the nervous system'}`} />
      {ready && screen === 'home' && <Home data={data} />}
      {ready && unit && screen === 'unit' && <UnitScreen key={unit.id} data={data} unit={unit} />}
      {ready && unit && screen === 'explore' && <Explore key={unit.id} data={data} unit={unit} partId={route[2] ?? null} />}
      {ready && unit && screen === 'practice' && <Round key={`${unit.id}/${mode.id}/${route[3] ?? ''}`} data={data} unit={unit} mode={mode.id} focus={route[3] ?? null} />}
      {(problem || failed) && <p className="alert" role="alert">{failed ?? problem}</p>}
    </main>
  );
}
