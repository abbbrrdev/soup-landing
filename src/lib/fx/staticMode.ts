import { useSyncExternalStore } from 'react';

/**
 * Static mode: every effect shows its final state. Print, screenshot tools
 * that capture the whole page and very tall viewports stretch the viewport to
 * the page height, and every scroll effect would fire at once — half-assembled
 * cards, a dissolved hero. When the viewport is taller than 2.5 screens, or
 * grows more than twice in one resize, the page switches to static mode for
 * the rest of the visit (`html.static-mode`).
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
  document.documentElement.classList.add('static-mode');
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

export function isStaticMode(): boolean {
  return off;
}

export function onStaticMode(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useStaticMode(): boolean {
  return useSyncExternalStore(onStaticMode, isStaticMode, () => false);
}
