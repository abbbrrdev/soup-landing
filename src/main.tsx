import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { initReveal } from './lib/fx/reveal';
import { afterFirstScreen } from './lib/afterFirstScreen';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/global.css';
import './styles/noise.css';

const container = document.getElementById('root');
if (!container) throw new Error('Root element not found');

initReveal();
// The torn panel edges are masks only (no layout): fetched once the first screen is painted.
afterFirstScreen.then(() => import('./styles/ragged.css')).catch(() => undefined);

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
