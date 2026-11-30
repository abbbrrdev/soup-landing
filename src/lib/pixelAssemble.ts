import { useCallback, useRef } from 'react';

/**
 * Cards "assemble from pixels" as they scroll into view: a noise mask
 * (public/fx/dissolve-0..7.png, scripts/gen-dissolve-masks.mjs) gets denser
 * with every step until the mask is removed.
 *
 * Off by default, so every automated check, full-page screenshot and print sees
 * the whole page. It switches on at the first real user scroll (wheel,
 * touchmove, scroll keys) and then only for the cards that are below the
 * viewport at that moment. Programmatic scrolling, resizing and reduced motion
 * never trigger it. A card that has assembled is left alone for good.
 */

const STEPS = 8;
const LAST = STEPS - 1;
const THRESHOLDS = Array.from({ length: 11 }, (_, i) => i / 10);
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

const registered = new Set<HTMLElement>();
const steps = new WeakMap<HTMLElement, number>();
let armed = false;
let observer: IntersectionObserver | undefined;

function setStep(el: HTMLElement, step: number) {
  steps.set(el, step);
  if (step >= LAST) {
    el.style.removeProperty('mask-image');
    el.style.removeProperty('-webkit-mask-image');
    el.removeAttribute('data-assemble');
    observer?.unobserve(el);
    return;
  }
  const url = `url(./fx/dissolve-${step}.png)`;
  el.style.setProperty('mask-image', url);
  el.style.setProperty('-webkit-mask-image', url);
  el.setAttribute('data-assemble', String(step));
}

function onIntersect(entries: IntersectionObserverEntry[]) {
  for (const entry of entries) {
    const el = entry.target as HTMLElement;
    const prev = steps.get(el) ?? 0;
    if (prev >= LAST) continue;
    // Share of the card in view; a card taller than the viewport counts as
    // fully in view once it fills it.
    const visible = entry.intersectionRect.height;
    const full = Math.min(entry.boundingClientRect.height, entry.rootBounds?.height ?? Infinity);
    const share = full > 0 ? visible / full : 0;
    const next = Math.max(prev, Math.min(LAST, Math.floor(share * STEPS)));
    if (next !== prev) setStep(el, next);
  }
}

function start(el: HTMLElement) {
  if (el.getBoundingClientRect().top <= window.innerHeight) return;
  setStep(el, 0);
  observer?.observe(el);
}

function arm(event: Event) {
  if (event instanceof KeyboardEvent && !SCROLL_KEYS.has(event.key)) return;
  disarmListeners();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (typeof IntersectionObserver === 'undefined') return;
  armed = true;
  observer = new IntersectionObserver(onIntersect, { threshold: THRESHOLDS });
  registered.forEach(start);
}

function disarmListeners() {
  window.removeEventListener('wheel', arm);
  window.removeEventListener('touchmove', arm);
  window.removeEventListener('keydown', arm);
}

if (typeof window !== 'undefined') {
  window.addEventListener('wheel', arm, { passive: true });
  window.addEventListener('touchmove', arm, { passive: true });
  window.addEventListener('keydown', arm);
}

/** Callback ref for a card that should assemble from pixels. */
export function usePixelAssemble<T extends HTMLElement>(): (node: T | null) => void {
  const current = useRef<T | null>(null);
  return useCallback((node: T | null) => {
    const prev = current.current;
    if (prev && prev !== node) {
      registered.delete(prev);
      observer?.unobserve(prev);
    }
    current.current = node;
    if (!node) return;
    registered.add(node);
    // Cards mounted after the first scroll (route change, filters) join in.
    if (armed && !steps.has(node)) start(node);
  }, []);
}
