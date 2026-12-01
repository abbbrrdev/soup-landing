import { isFxOff } from './fx/fxOff';
import type { Route } from '../routing/routes';

/**
 * Whether the opening animation (components/Intro) plays: once per visit
 * (sessionStorage; if storage is unavailable, once per page load), only on
 * the home page, never under reduced motion, never with effects off (a
 * stretched full-page capture). A deep link to a project skips it.
 */
const KEY = 'intro-seen';
let seenThisLoad = false;

export function introWanted(route: Route): boolean {
  if (typeof window === 'undefined' || seenThisLoad) return false;
  if (route.name !== 'home') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || isFxOff()) return false;
  try {
    if (window.sessionStorage.getItem(KEY)) return false;
  } catch {
    // No storage: the in-memory flag alone decides (once per load).
  }
  return true;
}

export function markIntroSeen(): void {
  seenThisLoad = true;
  try {
    window.sessionStorage.setItem(KEY, '1');
  } catch {
    // See introWanted.
  }
}
