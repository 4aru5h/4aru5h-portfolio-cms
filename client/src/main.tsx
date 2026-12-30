import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import '@fontsource-variable/host-grotesk/wght.css';
import './styles/index.css';
import App from './App';

const container = document.getElementById('root')!;
const tree = (
  <StrictMode>
    <App />
  </StrictMode>
);

// Prerendered in a build, empty in development. The page can already be read, so let it be painted before this runs.
if (container.hasChildNodes()) requestAnimationFrame(() => setTimeout(() => hydrateRoot(container, tree)));
else createRoot(container).render(tree);

