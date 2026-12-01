import { addCover, coveredElements, removeCover, runCover } from './revealCover';
import { clearParticles, spawnParticles } from './revealParticles';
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
 */

const SELECTOR = '[data-reveal], h1, h2, h3, h4, p, dl > div';
/** Page content only: the site nav is never animated. */
const SCOPE = 'main, footer';
const CARD_MS = 700;
const TEXT_MS = 500;
const CASCADE_MS = 60;
const CASCADE_MAX = 6;
const HERO_CASCADE_MS = 40;
/** Grace before a lost animationend is assumed. */
const SAFETY_MS = 200;
/** A block starts when 15% of it, or 15% of the viewport's height of it, is in view. */
const IN_VIEW_SHARE = 0.15;

type Kind = 'card' | 'text' | 'image';

const done = new WeakSet<Element>();
const waiting = new Set<HTMLElement>();
let observer: IntersectionObserver | undefined;
let mutations: MutationObserver | undefined;
let started = false;
let rescanQueued = false;

function kindOf(el: Element): Kind {
  const value = el.getAttribute('data-reveal');
  return value === 'card' || value === 'image' ? value : 'text';
}

/** Outermost blocks only, outside skipped areas and not hidden for screen readers only. */
function blocks(root: ParentNode = document): HTMLElement[] {
  const found = new Set<HTMLElement>();
  root.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => {
    if (!el.closest(SCOPE) || el.closest('[data-reveal-skip], nav, .visuallyHidden')) return;
    found.add(el);
  });
  return [...found].filter((el) => {
    for (let p = el.parentElement; p; p = p.parentElement) if (found.has(p)) return false;
    return true;
  });
}

function hide(el: HTMLElement) {
  if (kindOf(el) === 'image') addCover(el);
  else el.classList.add('rv-wait');
  waiting.add(el);
  observer?.observe(el);
}

function finish(el: HTMLElement) {
  removeCover(el);
  el.classList.remove('rv-wait', 'rv-run');
  el.style.removeProperty('--rv-delay');
  el.style.removeProperty('--rv-dur');
  waiting.delete(el);
  observer?.unobserve(el);
}

/** New blocks: below the viewport → hidden until they come in; anywhere else → left as they are. */
function adopt(list: HTMLElement[]) {
  const vh = window.innerHeight;
  for (const el of list) {
    if (done.has(el)) continue;
    done.add(el);
    if (el.getBoundingClientRect().top > vh) hide(el);
  }
}

function run(el: HTMLElement, rect: DOMRectReadOnly, delay: number) {
  waiting.delete(el);
  observer?.unobserve(el);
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
  mutations?.disconnect();
}

function queueRescan() {
  if (rescanQueued) return;
  rescanQueued = true;
  requestAnimationFrame(() => {
    rescanQueued = false;
    adopt(blocks());
  });
}

/** Starts once: hides every block below the viewport and assembles each as it comes in. */
export function start(): void {
  if (started || isStaticMode()) return;
  started = true;
  observer = new IntersectionObserver(onIntersect, {
    threshold: [0, IN_VIEW_SHARE, 2 * IN_VIEW_SHARE],
    rootMargin: '0px 0px -10% 0px',
  });
  adopt(blocks());
  // Blocks mounted later (route change, filters, a lazy section) join in.
  mutations = new MutationObserver(queueRescan);
  mutations.observe(document.getElementById('root') ?? document.body, {
    childList: true,
    subtree: true,
  });
  onStaticMode(stopAll);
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
