import { useSyncExternalStore } from 'react';

/**
 * Lite mode, for weak devices: the page looks the same at rest, but nothing
 * costly moves. No assembling from particles (blocks are simply there), the
 * company name in CSS dots instead of the canvas, no falling leaves or
 * fireflies, still scene edges, the theme switch as a cross-fade
 * (`html.fx-lite`).
 *
 * On when the device says it is weak — at most 4 GB of memory or 4 cores, read
 * only where the engine reports memory (Chromium; WebKit and Gecko round or
 * cap both numbers for privacy, which would put every iPhone in lite mode) —
 * or when the first seconds show it: the median frame over FPS_SAMPLE_MS of
 * visible time is longer than SLOW_FRAME_MS. Once on, on for the visit.
 *
 * `?fx=lite` / `?fx=full` forces it for this tab (sessionStorage), to check
 * either look on any device.
 */

const FPS_SAMPLE_MS = 2500;
const SLOW_FRAME_MS = 25;
/** Fewer frames than this (a hidden or frozen tab) say nothing. */
const MIN_FRAMES = 30;
/** Whatever happens, the sample ends this long after it started. */
const SAMPLE_LIMIT_MS = 10_000;
const WEAK_MEMORY_GB = 4;
const WEAK_CORES = 4;
const FORCE_KEY = 'fx';

let lite = false;
const listeners = new Set<() => void>();

function switchOn() {
  if (lite) return;
  lite = true;
  document.documentElement.classList.add('fx-lite');
  listeners.forEach((l) => l());
}

function forced(): 'lite' | 'full' | undefined {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get(FORCE_KEY);
    if (fromUrl === 'lite' || fromUrl === 'full') sessionStorage.setItem(FORCE_KEY, fromUrl);
    const value = sessionStorage.getItem(FORCE_KEY);
    return value === 'lite' || value === 'full' ? value : undefined;
  } catch {
    return undefined;
  }
}

export function weakHardware(nav: Navigator & { deviceMemory?: number }): boolean {
  if (typeof nav.deviceMemory !== 'number') return false;
  const cores = nav.hardwareConcurrency;
  return nav.deviceMemory <= WEAK_MEMORY_GB || (cores > 0 && cores <= WEAK_CORES);
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

/** Frame lengths for the first seconds of visible time; stops by itself. */
function sampleFrames() {
  const frames: number[] = [];
  let last = 0;
  let visibleMs = 0;
  let started = 0;
  const tick = (now: number) => {
    started ||= now;
    if (document.hidden) {
      last = 0;
    } else if (last) {
      const dt = now - last;
      // A pause longer than this is the tab or the thread stopped, not a frame.
      if (dt < 250) {
        frames.push(dt);
        visibleMs += dt;
      }
    }
    last = document.hidden ? 0 : now;
    if (lite) return;
    if (visibleMs < FPS_SAMPLE_MS && now - started < SAMPLE_LIMIT_MS) {
      requestAnimationFrame(tick);
      return;
    }
    if (frames.length >= MIN_FRAMES && median(frames) > SLOW_FRAME_MS) switchOn();
  };
  requestAnimationFrame(tick);
}

/** Decides from the device now and starts the frame sample; call once at startup. */
export function initLiteMode(): void {
  if (typeof window === 'undefined') return;
  const force = forced();
  if (force === 'full') return;
  if (force === 'lite' || weakHardware(navigator)) {
    switchOn();
    return;
  }
  sampleFrames();
}

export function isLite(): boolean {
  return lite;
}

export function onLiteMode(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLiteMode(): boolean {
  return useSyncExternalStore(onLiteMode, isLite, () => false);
}
