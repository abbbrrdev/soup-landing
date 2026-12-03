import { onLiteMode } from './liteMode';
import { revealBlocks } from './revealBlocks';
import { addCover, coveredElements, removeCover, runCover } from './revealCover';
import { clearParticles, spawnParticles } from './revealParticles';
import { scrollingByTouch, scrollingFast, watchScrollSpeed } from './scrollSpeed';
import { isStaticMode, onStaticMode } from './staticMode';

import './revealEngine.css';

/**
 * Engine of lib/fx/reveal: blocks assemble from micro-particles flying up
 * from below.
 *
 * - Each block gets ONE static mask (revealEngine.css): solid below a front
 *   line, 4px noise in a 12px band above it, nothing higher. Only the front
 *   (--rv) moves, 0 → 100% of the block, bottom to top. No image swaps, so
 *   nothing can flash. Particles rise to the front meanwhile (revealParticles).
 * - Pictures dissolve in instead (revealCover).
 * - Blocks that enter together go in a cascade, top to bottom, left to right;
 *   past the first few the rest start at once.
 * - During a fast scroll (lib/fx/scrollSpeed: over 4.5 screens a second) the
 *   blocks that come on screen during that very rush are shown finished at
 *   once, with no particles. With a wheel or trackpad nothing below the
 *   screen is touched, so once the rush stops the next blocks assemble
 *   again. A touch flick also finishes the hidden blocks up to a screen and a
 *   half below: on phones the compositor paints the flick ahead of the main
 *   thread, and the blocks just below are on screen before it can react.
 * - Lite mode (lib/fx/liteMode) switching on stops everything, like static mode.
 */

const CARD_MS = 700;
const TEXT_MS = 500;
const CASCADE_MS = 60;
const CASCADE_MAX = 6;
const HERO_CASCADE_MS = 40;
/** Grace before a lost animationend is assumed. */
const SAFETY_MS = 200;
/** A block starts when 15% of it, or 15% of the viewport's height of it, is in view. */
const IN_VIEW_SHARE = 0.15;
/**
 * Only a block whose top is further down than this many viewport heights may
 * be hidden; anything nearer is shown for good. During a flick the painted
 * page can run ahead of what the main thread measures (iOS, Android), and a
 * block just below the edge may already be on screen.
 */
const HIDE_BELOW = 1.5;
/**
 * Hidden blocks this far below the viewport are watched for a fast scroll: a
 * touch flick finishes all of them, a wheel only those already on screen
 * (the reveal observer itself waits for 15% of a block, 10% above the edge).
 */
const NEAR_MARGIN = '0px 0px 150% 0px';
/** A block that began assembling this recently is finished when a rush is noticed. */
const RUSH_START_MS = 250;

type Kind = 'card' | 'text' | 'image';

const done = new WeakSet<Element>();
const waiting = new Set<HTMLElement>();
/** Blocks assembling now, by when they started (performance.now). */
const running = new Map<HTMLElement, number>();
let observer: IntersectionObserver | undefined;
/** Hidden blocks less than NEAR_MARGIN below the viewport (or in it). */
const near = new Set<HTMLElement>();
let nearObserver: IntersectionObserver | undefined;
let mutations: MutationObserver | undefined;
let started = false;
let rescanQueued = false;

function kindOf(el: Element): Kind {
  const value = el.getAttribute('data-reveal');
  return value === 'card' || value === 'image' ? value : 'text';
}

function hide(el: HTMLElement) {
  if (kindOf(el) === 'image') addCover(el);
  else el.classList.add('rv-wait');
  waiting.add(el);
  observer?.observe(el);
  nearObserver?.observe(el);
}

function finish(el: HTMLElement) {
  removeCover(el);
  el.classList.remove('rv-wait', 'rv-run');
  el.style.removeProperty('--rv-delay');
  el.style.removeProperty('--rv-dur');
  waiting.delete(el);
  running.delete(el);
  observer?.unobserve(el);
  near.delete(el);
  nearObserver?.unobserve(el);
}

/**
 * A fast scroll: whatever hidden block is on screen (by touch: or less than
 * NEAR_MARGIN below it) is shown as it is, and so is any block that began
 * assembling during this rush's first moments, before it counted as fast.
 */
function finishNear() {
  if ((near.size === 0 && running.size === 0) || !scrollingFast()) return;
  const ahead = scrollingByTouch();
  const vh = window.innerHeight;
  const now = performance.now();
  running.forEach((since, el) => {
    if (now - since < RUSH_START_MS) finish(el);
  });
  near.forEach((el) => {
    if (waiting.has(el) && (ahead || el.getBoundingClientRect().top < vh)) finish(el);
  });
}

function onNear(entries: IntersectionObserverEntry[]) {
  for (const e of entries) {
    if (!(e.target instanceof HTMLElement)) continue;
    if (e.isIntersecting && waiting.has(e.target)) near.add(e.target);
    else near.delete(e.target);
  }
  finishNear();
}

/**
 * New blocks, decided once and synchronously, by where they are right now:
 * never seen and far below the viewport (HIDE_BELOW) → hidden until they come
 * in; anything else (seen before the engine started, on screen, near it or
 * above it) → left as it is, for good. Hiding is a mask or a cover only: the
 * block keeps its box, nothing around it moves.
 */
function adopt(list: HTMLElement[], seen?: WeakSet<Element>) {
  const limit = window.innerHeight * HIDE_BELOW;
  for (const el of list) {
    if (done.has(el)) continue;
    done.add(el);
    if (seen?.has(el)) continue;
    if (el.getBoundingClientRect().top > limit) hide(el);
  }
}

function run(el: HTMLElement, rect: DOMRectReadOnly, delay: number) {
  waiting.delete(el);
  observer?.unobserve(el);
  near.delete(el);
  nearObserver?.unobserve(el);
  running.set(el, performance.now());
  const kind = kindOf(el);
  if (kind === 'image') {
    runCover(el, delay, () => finish(el));
    return;
  }
  const duration = kind === 'card' ? CARD_MS : TEXT_MS;
  el.style.setProperty('--rv-delay', `${delay}ms`);
  el.style.setProperty('--rv-dur', `${duration}ms`);
  el.classList.add('rv-run');
  const onEnd = (event: AnimationEvent) => {
    // Only this block's own animation (descendants' animationend bubbles up).
    if (event.target !== el || event.animationName !== 'rv-up') return;
    el.removeEventListener('animationend', onEnd);
    finish(el);
  };
  el.addEventListener('animationend', onEnd);
  window.setTimeout(() => finish(el), delay + duration + SAFETY_MS);
  spawnParticles(el, rect, kind, performance.now() + delay, duration);
}

function onIntersect(entries: IntersectionObserverEntry[]) {
  if (scrollingFast()) {
    for (const e of entries) {
      if (e.isIntersecting && e.target instanceof HTMLElement && waiting.has(e.target)) {
        finish(e.target);
      }
    }
    return;
  }
  const vh = window.innerHeight;
  const ready = entries
    .filter((e) => {
      if (!e.isIntersecting || !(e.target instanceof HTMLElement) || !waiting.has(e.target)) {
        return false;
      }
      return (
        e.intersectionRatio >= IN_VIEW_SHARE || e.intersectionRect.height >= vh * IN_VIEW_SHARE
      );
    })
    .sort(
      (a, b) =>
        a.boundingClientRect.top - b.boundingClientRect.top ||
        a.boundingClientRect.left - b.boundingClientRect.left,
    );
  ready.forEach((entry, i) => {
    if (!(entry.target instanceof HTMLElement)) return;
    run(entry.target, entry.boundingClientRect, i < CASCADE_MAX ? i * CASCADE_MS : 0);
  });
}

function stopAll() {
  waiting.forEach(finish);
  coveredElements().forEach(finish);
  document.querySelectorAll<HTMLElement>('.rv-run').forEach(finish);
  clearParticles();
  observer?.disconnect();
  nearObserver?.disconnect();
  near.clear();
  mutations?.disconnect();
  window.removeEventListener('scroll', finishNear);
}

function queueRescan() {
  if (rescanQueued) return;
  rescanQueued = true;
  requestAnimationFrame(() => {
    rescanQueued = false;
    adopt(revealBlocks());
  });
}

/**
 * Starts once: hides every block far below the viewport that was never seen
 * (`seen`, recorded by lib/fx/reveal until now) and assembles each as it
 * comes in.
 */
export function start(seen?: WeakSet<Element>): void {
  if (started || isStaticMode()) return;
  started = true;
  observer = new IntersectionObserver(onIntersect, {
    threshold: [0, IN_VIEW_SHARE, 2 * IN_VIEW_SHARE],
    rootMargin: '0px 0px -10% 0px',
  });
  nearObserver = new IntersectionObserver(onNear, { rootMargin: NEAR_MARGIN });
  watchScrollSpeed();
  window.addEventListener('scroll', finishNear, { passive: true });
  adopt(revealBlocks(), seen);
  // Blocks mounted later (route change, filters, a lazy section) join in.
  mutations = new MutationObserver(queueRescan);
  mutations.observe(document.getElementById('root') ?? document.body, {
    childList: true,
    subtree: true,
  });
  onStaticMode(stopAll);
  onLiteMode(stopAll);
}

/**
 * The hero's text right after the opening animation: the given blocks are
 * hidden and assemble at once (no input needed), quickly and in a short
 * cascade, with the same mask and particles as every other block. Static
 * mode finishes them.
 */
export function assembleNow(elements: HTMLElement[]): void {
  if (isStaticMode()) return;
  elements.forEach((el) => {
    done.add(el);
    el.classList.add('rv-wait');
  });
  elements.forEach((el, i) => {
    run(el, el.getBoundingClientRect(), i * HERO_CASCADE_MS);
  });
  const off = onStaticMode(() => {
    elements.forEach(finish);
    off();
  });
}

/** Ends the hero's assembly at once (the visitor skipped the opening). */
export function finishNow(elements: HTMLElement[]): void {
  elements.forEach(finish);
}
