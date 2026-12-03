import { useSyncExternalStore } from 'react';

import { afterFirstScreen } from '../afterFirstScreen';

/**
 * Lite mode, for weak devices: the page looks the same at rest, but nothing
 * costly moves. No assembling from particles (blocks are simply there), the
 * company name in CSS dots instead of the canvas, no falling leaves or
 * fireflies, still scene edges, the theme switch as a cross-fade
 * (`html.fx-lite`).
 *
 * Decided by what the device does, not by what it says:
 * - `navigator.deviceMemory <= 2` (Chromium only; really weak Android phones)
 *   is the one hint taken at face value. Core counts are never read: Brave
 *   randomises them against fingerprinting, Safari and Firefox cap them.
 * - Otherwise the frame rate at rest: once the loader and the opening are
 *   over and the hero is painted (beginFpsCheck), frames are measured in
 *   windows of WINDOW_MS with no scrolling (a window with a scroll is thrown
 *   away). Lite only when the median frame is longer than SLOW_FRAME_MS in
 *   two windows in a row; one good window settles it as full.
 * Once decided, the mode stays for the visit; it never goes back and forth.
 *
 * `?fx=lite` / `?fx=full` forces it for this tab (sessionStorage), to check
 * either look on any device. `?fx=debug` prints the decision and why in one
 * console.info line.
 */

const WINDOW_MS = 2000;
const SLOW_FRAME_MS = 34;
const BAD_WINDOWS = 2;
const WEAK_MEMORY_GB = 2;
/** Fewer frames than this in a window (a hidden or frozen tab) say nothing. */
const MIN_FRAMES = 20;
/** A gap longer than this is the tab or the thread stopped, not a frame. */
const PAUSE_MS = 250;
/** After this long without a clean decision (always scrolling), it stays full. */
const GIVE_UP_MS = 20_000;
/** After the hero is painted, a moment for late work (fonts, lazy chunks) to settle. */
const SETTLE_MS = 500;
const FORCE_KEY = 'fx';

type Decision = 'pending' | 'full' | 'lite';

let lite = false;
let decision: Decision = 'pending';
let debug = false;
let checkRequested = false;
let checkStarted = false;
const listeners = new Set<() => void>();

const THRESHOLDS = `thresholds: deviceMemory<=${WEAK_MEMORY_GB}GB, median frame>${SLOW_FRAME_MS}ms in ${BAD_WINDOWS} calm ${WINDOW_MS}ms windows`;

function report(why: string) {
  if (!debug) return;
  console.info(`[fx] ${lite ? 'lite' : 'full'}: ${why}; ${THRESHOLDS}`);
}

function decide(next: 'full' | 'lite', why: string) {
  if (decision !== 'pending') return;
  decision = next;
  if (next === 'lite') {
    lite = true;
    document.documentElement.classList.add('fx-lite');
    listeners.forEach((l) => l());
  }
  report(why);
}

function readParams(): 'lite' | 'full' | undefined {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get(FORCE_KEY);
    if (fromUrl === 'debug') debug = true;
    if (fromUrl === 'lite' || fromUrl === 'full') sessionStorage.setItem(FORCE_KEY, fromUrl);
    const value = sessionStorage.getItem(FORCE_KEY);
    return value === 'lite' || value === 'full' ? value : undefined;
  } catch {
    return undefined;
  }
}

export function weakHardware(nav: Navigator & { deviceMemory?: number }): boolean {
  return typeof nav.deviceMemory === 'number' && nav.deviceMemory <= WEAK_MEMORY_GB;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

/**
 * Pure: the verdict after one more calm window, given how many bad windows
 * came right before it. Too few frames → no verdict, the streak unchanged.
 */
export function judgeWindow(
  frames: number[],
  badStreak: number,
): { verdict: 'full' | 'lite' | undefined; badStreak: number } {
  if (frames.length < MIN_FRAMES) return { verdict: undefined, badStreak };
  if (median(frames) <= SLOW_FRAME_MS) return { verdict: 'full', badStreak: 0 };
  const streak = badStreak + 1;
  return { verdict: streak >= BAD_WINDOWS ? 'lite' : undefined, badStreak: streak };
}

/** Calm windows of frames, one after another, until a verdict. */
function measure() {
  let frames: number[] = [];
  let windowStart = 0;
  let last = 0;
  let scrolled = false;
  let badStreak = 0;
  let lastMedian = 0;
  const began = performance.now();
  const onScroll = () => {
    scrolled = true;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  const restart = (now: number) => {
    frames = [];
    windowStart = now;
    last = 0;
    scrolled = false;
  };
  const end = (verdict: 'full' | 'lite', why: string) => {
    window.removeEventListener('scroll', onScroll);
    decide(verdict, why);
  };
  const tick = (now: number) => {
    if (decision !== 'pending') {
      window.removeEventListener('scroll', onScroll);
      return;
    }
    if (now - began > GIVE_UP_MS) {
      end('full', 'no calm moment to measure the frame rate');
      return;
    }
    if (!windowStart || document.hidden || scrolled) {
      // A scroll (or a hidden tab) spoils the window: start a fresh one.
      if (scrolled) badStreak = 0;
      restart(now);
    } else {
      if (last && now - last < PAUSE_MS) frames.push(now - last);
      last = now;
      if (now - windowStart >= WINDOW_MS) {
        const judged = judgeWindow(frames, badStreak);
        if (frames.length >= MIN_FRAMES) lastMedian = median(frames);
        badStreak = judged.badStreak;
        const at = `median frame ${lastMedian.toFixed(1)}ms`;
        if (judged.verdict === 'full') {
          end('full', at);
          return;
        }
        if (judged.verdict === 'lite') {
          end('lite', `${at}, ${BAD_WINDOWS} slow calm windows in a row`);
          return;
        }
        restart(now);
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function startCheck() {
  if (!checkRequested || checkStarted || decision !== 'pending') return;
  checkStarted = true;
  void afterFirstScreen.then(() => window.setTimeout(measure, SETTLE_MS));
}

/** Decides from the device now if it can; call once at startup. */
export function initLiteMode(): void {
  if (typeof window === 'undefined') return;
  const force = readParams();
  if (force) {
    decide(force, `forced by ?fx=${force}`);
    return;
  }
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (weakHardware(navigator)) {
    decide('lite', `deviceMemory ${memory}GB`);
    return;
  }
  startCheck();
}

/**
 * The loader and the opening animation are over: the frame rate at rest can
 * be measured now (once the hero is painted). Called by App; idempotent.
 */
export function beginFpsCheck(): void {
  if (typeof window === 'undefined') return;
  checkRequested = true;
  startCheck();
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
