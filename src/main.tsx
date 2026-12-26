import { createRoot } from 'react-dom/client';
import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource/atkinson-hyperlegible-mono/500.css';
import './ui/styles.css';
import { App } from './App';
import { useStore } from './data/store';

document.documentElement.dataset.theme = useStore.getState().settings.theme;
createRoot(document.getElementById('root')!).render(<App />);
