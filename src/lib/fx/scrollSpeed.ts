/**
 * Whether the page is being scrolled too fast for scroll effects to be worth
 * it: more than FAST_SCREENS_PER_S viewport heights a second, measured as the
 * distance covered over the last WINDOW_MS (not from one event to the next,
 * which jumps around with trackpad and wheel deltas). Blocks that come in
 * then are shown at once, finished (revealEngine). Long frames say nothing
 * here: the effects' own work makes them, and a calm scroll must still
 * assemble.
 *
 * No animation loop of its own: one entry per scroll event.
 */

/** ~4 screens a second; Firefox's smooth wheel scrolling peaks just over 4 on a calm trackpad. */
const FAST_SCREENS_PER_S = 4.5;
const WINDOW_MS = 250;
/** A touch flick from rest is judged after this long at the earliest. */
const MIN_SPAN_MS = 60;
/** The movement before the first scroll event of a flick. */
const FRAME_MS = 16;
/** After the last scroll event, scrolling counts as over. */
const STOP_MS = 150;

interface Sample {
  t: number;
  y: number;
}

/** Scroll positions, oldest first; the first one is at or before the window start. */
let samples: Sample[] = [];
let installed = false;
/** The last scrolling input was a finger (touch flick), not a wheel or trackpad. */
let touch = false;

/**
 * Pure: px per ms over the WINDOW_MS before `now`. `history` holds the
 * positions in time order; the position at the window's start is the last
 * one at or before it (nothing moved in between), else the oldest known.
 *
 * `sinceStart`: when the movement began inside the window (a flick from
 * rest), divide by the time it has been moving (at least MIN_SPAN_MS)
 * instead of the whole window, so a touch flick is caught at once. Wheel and
 * trackpad keep the whole window: their bursts are short and peaky.
 */
export function windowSpeed(history: readonly Sample[], now: number, sinceStart = false): number {
  const last = history[history.length - 1];
  if (!last) return 0;
  const from = now - WINDOW_MS;
  let anchorAt = 0;
  for (let i = 0; i < history.length; i += 1) {
    if (history[i]!.t > from) break;
    anchorAt = i;
  }
  const anchor = history[anchorAt]!;
  let span = WINDOW_MS;
  const firstMove = history[anchorAt + 1];
  if (sinceStart && firstMove && firstMove.t > from) {
    span = Math.min(WINDOW_MS, Math.max(MIN_SPAN_MS, now - firstMove.t + FRAME_MS));
  }
  return Math.abs(last.y - anchor.y) / span;
}

/** Pure: whether `speed` (px/ms) is fast for a viewport `vh` px tall. */
export function isFast(speed: number, vh: number): boolean {
  return speed * 1000 > FAST_SCREENS_PER_S * vh;
}

function onScroll() {
  const t = performance.now();
  samples.push({ t, y: window.scrollY });
  // Keep one sample older than the window: the position at its start.
  const from = t - WINDOW_MS;
  let drop = 0;
  while (drop + 1 < samples.length && samples[drop + 1]!.t <= from) drop += 1;
  if (drop) samples = samples.slice(drop);
}

/** Starts measuring (idempotent). */
export function watchScrollSpeed(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  samples = [{ t: performance.now(), y: window.scrollY }];
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('touchstart', () => (touch = true), { passive: true });
  window.addEventListener('wheel', () => (touch = false), { passive: true });
}

export function scrollingFast(): boolean {
  const now = performance.now();
  const last = samples[samples.length - 1];
  if (!last || now - last.t > STOP_MS) return false;
  return isFast(windowSpeed(samples, now, touch), window.innerHeight);
}

/** Whether the current scroll is a touch flick (see revealEngine). */
export function scrollingByTouch(): boolean {
  return touch;
}
