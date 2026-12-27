import { useEffect, useState, useSyncExternalStore } from 'react';
import { loadAtlas, OPEN_UNITS, type Data } from './data/atlas';
import { useStore } from './data/store';
import { MODES } from './data/types';
import { useStage, Viewer } from './scene/Viewer';
import { Explore } from './ui/Explore';
import { FunctionRound } from './ui/Functions';
import { Practice } from './ui/Practice';
import { UnitScreen } from './ui/UnitScreen';

const subscribe = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
const useRoute = () => useSyncExternalStore(subscribe, () => location.hash.slice(1)).split('/').filter(Boolean);
const loading = loadAtlas(); // starts before the first paint

export function App() {
  const [data, setData] = useState<Data | null>(null), [error, setError] = useState(''), route = useRoute();
  const { ready, open, problem, settings } = useStore(), failed = useStage((s) => s.failed);
  useEffect(() => { void open(); loading.then(setData, () => setError('The anatomy data could not be loaded. Run “npm run assets” to build it, then reload.')); }, [open]);
  useEffect(() => { document.documentElement.dataset.theme = settings.theme; document.querySelector('meta[name=theme-color]')?.setAttribute('content', settings.theme === 'dark' ? '#0e1217' : '#eceff3'); }, [settings.theme]);
  if (error) return <p className="empty" role="alert">{error}</p>;
  if (!data) return <p className="empty">Loading the brain…</p>;
  const unit = data.unit.get(OPEN_UNITS[0]!)!, screen = route[0] === 'explore' || route[0] === 'practice' ? route[0] : 'unit';
  const mode = MODES.find((m) => m.id === route[1]) ?? MODES[0]!, Round = mode.about === 'function' ? FunctionRound : Practice;
  return (
    <main className="app" data-screen={screen}>
      <Viewer meshes={data.atlas.meshes} label={`3D model: ${unit.title}`} />
      {ready && screen === 'unit' && <UnitScreen data={data} unit={unit} />}
      {ready && screen === 'explore' && <Explore data={data} unit={unit} partId={route[1] ?? null} />}
      {ready && screen === 'practice' && <Round key={`${mode.id}/${route[2] ?? ''}`} data={data} unit={unit} mode={mode.id} focus={route[2] ?? null} />}
      {(problem || failed) && <p className="alert" role="alert">{failed ?? problem}</p>}
    </main>
  );
}
