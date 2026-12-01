/**
 * The theme switch as a pixel circle: the new theme grows from the toggle
 * button out to the farthest corner, with a torn 8px-noise edge (see the
 * ::view-transition rules in global.css). Needs View Transitions; without
 * them, or under reduced motion, the theme simply changes at once. Clicks
 * during a running transition are ignored.
 */

/** Width of the torn band outside the solid circle. */
const BAND = 40;

let running = false;

export interface Point {
  x: number;
  y: number;
}

/** Runs `apply` (which must change the DOM synchronously) inside a pixel-circle transition from `origin`. */
export function switchThemeFrom(origin: Point, apply: () => void): void {
  if (running) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (typeof document.startViewTransition !== 'function' || reduced) {
    apply();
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
  running = true;
  const transition = document.startViewTransition(apply);
  transition.finished.finally(() => {
    running = false;
  });
}

export function themeTransitionRunning(): boolean {
  return running;
}
