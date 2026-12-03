import { isLite } from './liteMode';
import { revealBlocks } from './revealBlocks';
import { isStaticMode } from './staticMode';

/**
 * Blocks assemble from micro-particles as they scroll in (the engine is
 * revealEngine.ts, a separate chunk; what a block is: revealBlocks.ts). Off by
 * default, so print, screenshot tools, crawlers and anyone who never scrolls
 * see the whole page: it switches on at the first real user scroll (wheel,
 * touchmove, scroll keys), never under reduced motion, in static mode or in
 * lite mode (lib/fx/liteMode: weak devices show every block as it is). Each
 * block assembles once.
 *
 * One rule, the same in every engine: a block the visitor has seen is never
 * hidden again. Until the engine starts, every block that touches the viewport
 * is recorded as seen (the page can scroll without the input we wait for: a
 * restored position on reload, a scrollbar drag, Safari's momentum before its
 * first wheel event reaches us); the engine then only hides blocks that were
 * never seen and are more than 1.5 viewport heights below it (revealEngine).
 */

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

/**
 * Below the viewport's bottom edge, this share of its height still counts as
 * seen: the main thread's idea of the scroll position can lag what is painted
 * during momentum scrolling (Safari, iOS).
 */
const SEEN_MARGIN = '0px 0px 12% 0px';

const loadEngine = () => import('./revealEngine');

const seen = new WeakSet<Element>();
let seenObserver: IntersectionObserver | undefined;
let seenMutations: MutationObserver | undefined;
let rescanQueued = false;

function markSeen(entries: IntersectionObserverEntry[]) {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    seen.add(entry.target);
    seenObserver?.unobserve(entry.target);
  }
}

function observeBlocks() {
  rescanQueued = false;
  if (!seenObserver) return;
  for (const el of revealBlocks()) if (!seen.has(el)) seenObserver.observe(el);
}

function watchSeen() {
  if (typeof IntersectionObserver === 'undefined') return;
  seenObserver = new IntersectionObserver(markSeen, { rootMargin: SEEN_MARGIN });
  observeBlocks();
  seenMutations = new MutationObserver(() => {
    if (rescanQueued) return;
    rescanQueued = true;
    requestAnimationFrame(observeBlocks);
  });
  seenMutations.observe(document.getElementById('root') ?? document.body, {
    childList: true,
    subtree: true,
  });
}

/** Everything seen so far, the pending observations included; stops watching. */
function takeSeen(): WeakSet<Element> {
  if (seenObserver) markSeen(seenObserver.takeRecords());
  seenObserver?.disconnect();
  seenMutations?.disconnect();
  seenObserver = undefined;
  seenMutations = undefined;
  return seen;
}

function arm(event: Event) {
  if (event instanceof KeyboardEvent && !SCROLL_KEYS.has(event.key)) return;
  disarm();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || isStaticMode() || isLite()) {
    takeSeen();
    return;
  }
  if (typeof IntersectionObserver === 'undefined') return;
  loadEngine()
    .then((engine) => engine.start(takeSeen()))
    .catch(() => {
      // Without the engine the page simply stays as it is: fully visible.
      takeSeen();
    });
}

function disarm() {
  window.removeEventListener('wheel', arm);
  window.removeEventListener('touchmove', arm);
  window.removeEventListener('keydown', arm);
}

/**
 * Installs the first-input listeners and starts recording what is seen. The
 * engine chunk (~4 KB) is fetched only at the first input, so it never
 * competes with the first screen.
 */
export function initReveal(): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  window.addEventListener('wheel', arm, { passive: true });
  window.addEventListener('touchmove', arm, { passive: true });
  window.addEventListener('keydown', arm);
  // The root is filled by React right after this runs.
  requestAnimationFrame(watchSeen);
}
