/**
 * Whether the page is being scrolled too fast for scroll effects to be worth
 * it: faster than FAST_SCREENS_PER_S viewport heights a second, or with frames
 * longer than SLOW_FRAME_MS (the main thread cannot keep up). Blocks that come
 * in then are shown at once, finished (revealEngine).
 *
 * No animation loop of its own: scroll events come once per frame while the
 * page moves, so the time between two of them is the frame time.
 */

const FAST_SCREENS_PER_S = 1.5;
const SLOW_FRAME_MS = 32;
/** A gap longer than this is a pause in scrolling, not a frame. */
const PAUSE_MS = 200;
/** After the last scroll event, scrolling counts as over. */
const STOP_MS = 150;
/** How long a slow frame keeps the page in "fast" mode. */
const SLOW_HOLD_MS = 300;

let lastY = 0;
let lastT = 0;
/** px per ms, smoothed. */
let speed = 0;
let slowAt = -Infinity;
let installed = false;

/** Pure: the next smoothed speed and whether this gap was a slow frame. */
export function step(
  prev: { speed: number },
  dy: number,
  dt: number,
): { speed: number; slowFrame: boolean } {
  if (dt <= 0) return { speed: prev.speed, slowFrame: false };
  const now = Math.abs(dy) / dt;
  if (dt > PAUSE_MS) return { speed: now, slowFrame: false };
  return { speed: prev.speed * 0.5 + now * 0.5, slowFrame: dt > SLOW_FRAME_MS };
}

/** Pure: whether `speed` (px/ms) is fast for a viewport `vh` px tall. */
export function isFast(speed: number, vh: number): boolean {
  return speed * 1000 > FAST_SCREENS_PER_S * vh;
}

function onScroll() {
  const now = performance.now();
  const y = window.scrollY;
  const next = step({ speed }, y - lastY, now - lastT);
  speed = next.speed;
  if (next.slowFrame) slowAt = now;
  lastY = y;
  lastT = now;
}

/** Starts measuring (idempotent). */
export function watchScrollSpeed(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  lastY = window.scrollY;
  lastT = performance.now();
  window.addEventListener('scroll', onScroll, { passive: true });
}

export function scrollingFast(): boolean {
  const now = performance.now();
  if (now - lastT > STOP_MS) return false;
  return isFast(speed, window.innerHeight) || now - slowAt < SLOW_HOLD_MS;
}
