import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { initReveal } from './lib/fx/reveal';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/global.css';
import './styles/ragged.css';
import './styles/noise.css';

const container = document.getElementById('root');
if (!container) throw new Error('Root element not found');

initReveal();

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
