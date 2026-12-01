import { isStaticMode } from './staticMode';

/**
 * Blocks assemble from micro-particles as they scroll in (the engine is
 * revealEngine.ts, a separate chunk). Off by default, so print, screenshot
 * tools, crawlers and anyone who never scrolls see the whole page: it switches
 * on at the first real user scroll (wheel, touchmove, scroll keys), never
 * under reduced motion or in static mode, and then only for blocks that are
 * below the viewport at that moment. Each block assembles once.
 *
 * What is a block: an element with data-reveal ("card" or "group"), or a
 * heading / paragraph / definition row (h1–h4, p, dl > div) — the outermost
 * one only, so the text inside a card is never animated twice. Areas with
 * data-reveal-skip (the hero, the project header) are left alone.
 */

const SCROLL_KEYS = new Set([
  'ArrowDown',
  'ArrowUp',
  'PageDown',
  'PageUp',
  ' ',
  'Spacebar',
  'End',
  'Home',
]);

const loadEngine = () => import('./revealEngine');

function arm(event: Event) {
  if (event instanceof KeyboardEvent && !SCROLL_KEYS.has(event.key)) return;
  disarm();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (isStaticMode() || typeof IntersectionObserver === 'undefined') return;
  // The blocks below the fold are measured now (before the scroll moves them
  // into view); the engine hides them synchronously when it starts.
  loadEngine()
    .then((engine) => engine.start())
    .catch(() => {
      // Without the engine the page simply stays as it is: fully visible.
    });
}

function disarm() {
  window.removeEventListener('wheel', arm);
  window.removeEventListener('touchmove', arm);
  window.removeEventListener('keydown', arm);
}

/**
 * Installs the first-input listeners. The engine chunk (~4 KB) is fetched only
 * then, so it never competes with the first screen.
 */
export function initReveal(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('wheel', arm, { passive: true });
  window.addEventListener('touchmove', arm, { passive: true });
  window.addEventListener('keydown', arm);
}
