import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/jetbrains-mono';
import './styles/index.css';
import App from './App';
import { shouldPlayIntro } from './components/Intro';

// Decided before the first render so the hero can hold its entrance until the intro lifts.
if (shouldPlayIntro()) document.documentElement.classList.add('intro-play');

const container = document.getElementById('root')!;
const tree = (
  <StrictMode>
    <App />
  </StrictMode>
);

if (container.hasChildNodes()) {
  hydrateRoot(container, tree);
} else {
  createRoot(container).render(tree);
}
