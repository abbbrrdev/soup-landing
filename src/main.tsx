import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App';
import { afterFirstScreen } from './lib/afterFirstScreen';
import { initLiteMode } from './lib/fx/liteMode';
import { initReveal } from './lib/fx/reveal';
import { watchScrollSpeed } from './lib/fx/scrollSpeed';
import { initScrollMemory } from './routing/scrollMemory';

import './styles/fonts.css';
import './styles/tokens.css';
import './styles/global.css';
import './styles/noise.css';

const container = document.getElementById('root');
if (!container) throw new Error('Root element not found');

initScrollMemory();
initLiteMode();
watchScrollSpeed();
initReveal();
// The metric-matched fallback faces (fonts.css) are local fonts, which some
// engines (Firefox) load only on first use: one frame in the plain system font,
// then a reflow. Asked for now, they are ready long before the first render.
if (document.fonts?.load) {
  for (const face of [
    '400 1em "Inter Fallback"',
    '600 1em "Inter Fallback"',
    '400 1em "Space Mono Fallback"',
    '700 1em "Space Mono Fallback"',
  ]) {
    document.fonts.load(face).catch(() => undefined);
  }
}
// The torn panel edges are masks only (no layout): fetched once the first screen is painted.
afterFirstScreen.then(() => import('./styles/ragged.css')).catch(() => undefined);

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
