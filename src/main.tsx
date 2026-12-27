import { createRoot } from 'react-dom/client';
import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource/atkinson-hyperlegible-mono/500.css';
import './ui/styles.css';
import { App } from './App';
import { setAppIcon } from './data/host';
import { useStore } from './data/store';

document.documentElement.dataset.look = useStore.getState().settings.theme;
createRoot(document.getElementById('root')!).render(<App />);
void setAppIcon().catch(() => { /* a plain tile will do */ });
