import { useSyncExternalStore } from 'react';

/**
 * "Effects off": a full-page capture (Playwright fullPage, some screenshot
 * tools) stretches the viewport to the whole page height. Every scroll effect
 * would then fire at once — half-assembled cards, a dissolved hero. When the
 * viewport is taller than 2.5 screens, or grows more than twice in one
 * resize, effects switch off for the rest of the visit: `html.fx-off`, and
 * every effect shows its final state.
 */

const TALL_FACTOR = 2.5;
const JUMP_FACTOR = 2;

let off = false;
const listeners = new Set<() => void>();

function screenHeight(): number {
  return window.screen?.height || window.innerHeight;
}

function switchOff() {
  if (off) return;
  off = true;
  document.documentElement.classList.add('fx-off');
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  let lastHeight = window.innerHeight;
  if (lastHeight > TALL_FACTOR * screenHeight()) switchOff();
  window.addEventListener('resize', () => {
    const h = window.innerHeight;
    if (h > TALL_FACTOR * screenHeight() || h > JUMP_FACTOR * lastHeight) switchOff();
    lastHeight = h;
  });
}

export function isFxOff(): boolean {
  return off;
}

export function onFxOff(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useFxOff(): boolean {
  return useSyncExternalStore(onFxOff, isFxOff, () => false);
}
