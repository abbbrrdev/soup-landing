import { isLite } from './liteMode';

/**
 * The theme switch as a pixel circle: the new theme grows from the toggle
 * button out to the farthest corner, with a torn pixel-noise edge (see the
 * ::view-transition rules in global.css), in 700ms, ease-in-out. Without View
 * Transitions, or when one cannot start or fails, the colours cross-fade in
 * 350ms (.theme-fade) — never a pixel circle; under reduced motion the theme
 * simply changes at once. Clicks during a running switch are ignored. When a
 * switch is over, every temporary class and variable is gone and
 * THEME_SWITCHED is dispatched on window.
 */

/** Length of the fallback cross-fade (keep in step with .theme-fade). */
const FADE_MS = 350;
/** Length of the pixel circle (keep in step with ::view-transition-new(root)). */
const CIRCLE_MS = 700;
/** A View Transition still running this long after its circle is skipped to the end. */
const STUCK_MS = CIRCLE_MS + 800;

/** Window event after every theme switch, once the page shows only the new theme. */
export const THEME_SWITCHED = 'themeswitched';

const switched = () => window.dispatchEvent(new Event(THEME_SWITCHED));

/** Width of the torn band outside the solid circle. */
const BAND = 40;
const VARS = ['--vt-x', '--vt-y', '--vt-max'] as const;

let running = false;
/** A View Transition is animating the switch (it cross-fades everything itself). */
let viewTransition = false;

export interface Point {
  x: number;
  y: number;
}

function canViewTransition(): boolean {
  return 'startViewTransition' in document && typeof document.startViewTransition === 'function';
}

/** The 350ms cross-fade of colours; `apply` runs now. */
function crossFade(apply: () => void): void {
  const root = document.documentElement;
  running = true;
  root.classList.add('theme-fade');
  try {
    apply();
  } finally {
    window.setTimeout(() => {
      root.classList.remove('theme-fade');
      running = false;
      switched();
    }, FADE_MS + 40);
  }
}

/** Runs `apply` (which must change the DOM synchronously) inside a pixel-circle transition from `origin`. */
export function switchThemeFrom(origin: Point, apply: () => void): void {
  if (running) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    apply();
    switched();
    return;
  }
  // Lite mode (weak devices): the cross-fade, not a full-screen transition.
  if (!canViewTransition() || isLite()) {
    crossFade(apply);
    return;
  }
  const root = document.documentElement;
  const radius = Math.hypot(
    Math.max(origin.x, window.innerWidth - origin.x),
    Math.max(origin.y, window.innerHeight - origin.y),
  );
  root.style.setProperty('--vt-x', `${origin.x}px`);
  root.style.setProperty('--vt-y', `${origin.y}px`);
  root.style.setProperty('--vt-max', `${Math.ceil(radius + BAND)}px`);
  const cleanUp = () => VARS.forEach((name) => root.style.removeProperty(name));

  let applied = false;
  const applyOnce = () => {
    if (applied) return;
    applied = true;
    apply();
  };

  let transition: ViewTransition;
  try {
    transition = document.startViewTransition(applyOnce);
  } catch {
    cleanUp();
    crossFade(applyOnce);
    return;
  }
  running = true;
  viewTransition = true;
  const stuck = window.setTimeout(() => transition.skipTransition(), STUCK_MS);
  // A transition that cannot animate (aborted, hidden document) still runs the update.
  transition.ready.catch(() => undefined);
  transition.finished
    .catch(() => undefined)
    .finally(() => {
      window.clearTimeout(stuck);
      cleanUp();
      viewTransition = false;
      if (applied) {
        running = false;
        switched();
      } else {
        // The update never ran: switch with the cross-fade instead.
        running = false;
        crossFade(applyOnce);
      }
    });
}

/** True while a View Transition switches the theme: parts with their own fades skip them. */
export function themeViewTransitionRunning(): boolean {
  return viewTransition;
}
