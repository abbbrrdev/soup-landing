/**
 * The theme switch as a pixel circle: the new theme grows from the toggle
 * button out to the farthest corner, with a torn pixel-noise edge (see the
 * ::view-transition rules in global.css), in 700ms, ease-in-out. Without View
 * Transitions the colours cross-fade in 350ms (.theme-fade); under reduced
 * motion the theme simply changes at once. Clicks during a running switch are
 * ignored. When a switch is over, THEME_SWITCHED is dispatched on window.
 */

/** Length of the fallback cross-fade (keep in step with .theme-fade). */
const FADE_MS = 350;

/** Window event after every theme switch, once the page shows only the new theme. */
export const THEME_SWITCHED = 'themeswitched';

const switched = () => window.dispatchEvent(new Event(THEME_SWITCHED));

/** Width of the torn band outside the solid circle. */
const BAND = 40;

let running = false;
/** A View Transition is animating the switch (it cross-fades everything itself). */
let viewTransition = false;

export interface Point {
  x: number;
  y: number;
}

/** Runs `apply` (which must change the DOM synchronously) inside a pixel-circle transition from `origin`. */
export function switchThemeFrom(origin: Point, apply: () => void): void {
  if (running) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    apply();
    switched();
    return;
  }
  const root = document.documentElement;
  if (typeof document.startViewTransition !== 'function') {
    running = true;
    root.classList.add('theme-fade');
    apply();
    window.setTimeout(() => {
      root.classList.remove('theme-fade');
      running = false;
      switched();
    }, FADE_MS + 40);
    return;
  }
  const radius = Math.hypot(
    Math.max(origin.x, window.innerWidth - origin.x),
    Math.max(origin.y, window.innerHeight - origin.y),
  );
  root.style.setProperty('--vt-x', `${origin.x}px`);
  root.style.setProperty('--vt-y', `${origin.y}px`);
  root.style.setProperty('--vt-max', `${Math.ceil(radius + BAND)}px`);
  running = true;
  viewTransition = true;
  const transition = document.startViewTransition(apply);
  transition.finished.finally(() => {
    running = false;
    viewTransition = false;
    switched();
  });
}

/** True while a View Transition switches the theme: parts with their own fades skip them. */
export function themeViewTransitionRunning(): boolean {
  return viewTransition;
}
