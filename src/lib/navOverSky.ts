import { type RefObject, useEffect, useRef, useSyncExternalStore } from 'react';

/**
 * Whether the sticky nav currently sits over a "sky" (the home hero or a
 * project page header). The sky marks its bottom with a sentinel; while that
 * sentinel is still below the nav, the nav bar stays fully transparent.
 */

// Starts true: every page with a sky reports at once, and the nav must not flash glass on load.
let overSky = true;
const listeners = new Set<() => void>();

function set(value: boolean) {
  if (value === overSky) return;
  overSky = value;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useNavOverSky(): boolean {
  return useSyncExternalStore(subscribe, () => overSky);
}

/** First-paint fallback of --nav-height (tokens.css: 3.625rem). */
const NAV_HEIGHT_FALLBACK_PX = 58;

/** The sticky nav's real height, as SiteNav measures it into --nav-height. */
export function navHeightPx(): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue('--nav-height');
  return parseFloat(value) || NAV_HEIGHT_FALLBACK_PX;
}

/** Ref for a 1px element at the very bottom of a sky (below its pixel edge). */
export function useSkySentinel<T extends Element>(): RefObject<T> {
  const ref = useRef<T>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const navHeight = navHeightPx();
    // The root's top edge is moved down to the nav's bottom: the sentinel stops
    // intersecting once it scrolls up behind the nav.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        set(entry.isIntersecting || entry.boundingClientRect.top > navHeight);
      },
      { rootMargin: `-${Math.round(navHeight)}px 0px 0px 0px` },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      set(false);
    };
  }, []);

  return ref;
}
