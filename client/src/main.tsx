import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/jetbrains-mono';
import './styles/index.css';
import App from './App';

const container = document.getElementById('root')!;
const tree = (
  <StrictMode>
    <App />
  </StrictMode>
);

// Prerendered in a build, empty in development.
if (container.hasChildNodes()) hydrateRoot(container, tree);
else createRoot(container).render(tree);
