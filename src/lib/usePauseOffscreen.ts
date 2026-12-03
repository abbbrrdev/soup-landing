import { useCallback, useRef } from 'react';

/**
 * Pauses the endless CSS animations inside an element (clouds, fireflies,
 * twinkling stars, pulsing dots) while it is off screen: `data-offscreen` on
 * the element, paused by one rule in global.css. One shared observer; no
 * re-render. Hidden tabs are not animated by the browser anyway.
 */
let shared: IntersectionObserver | undefined;

function observer(): IntersectionObserver | undefined {
  if (typeof IntersectionObserver === 'undefined') return undefined;
  shared ??= new IntersectionObserver((entries) => {
    for (const e of entries) e.target.toggleAttribute('data-offscreen', !e.isIntersecting);
  });
  return shared;
}

export function usePauseOffscreen<T extends Element>(): (el: T | null) => void {
  const current = useRef<T | null>(null);
  return useCallback((el: T | null) => {
    if (current.current) observer()?.unobserve(current.current);
    current.current = el;
    if (el) observer()?.observe(el);
  }, []);
}
