import { isFxOff, onFxOff } from './fxOff';
import './revealEngine.css';

/**
 * Engine of lib/fx/reveal: blocks assemble from micro-particles flying up
 * from below.
 *
 * - Each block gets ONE static mask (revealEngine.css): solid below a front
 *   line, 4px noise in a 12px band above it, nothing higher. Only the front
 *   (--rv) moves, 0 → 100% of the block, bottom to top. No image swaps, so
 *   nothing can flash.
 * - Meanwhile 2–3px square particles rise from 40–120px below the block to
 *   the front line and fade out there, drawn on one fixed canvas. The loop
 *   runs only while particles are alive.
 * - Blocks that enter together go in a cascade: 60ms apart, top to bottom,
 *   left to right, at most six in a row; the rest start at once.
 * - No layout reads in the loop: a block's box is read once (from the
 *   IntersectionObserver entry) and particles live in page coordinates.
 */

const SELECTOR = '[data-reveal], h1, h2, h3, h4, p, dl > div';
/** Page content only: the site nav is never animated. */
const SCOPE = 'main, footer';
const CARD_MS = 700;
const TEXT_MS = 500;
const CASCADE_MS = 60;
const CASCADE_MAX = 6;
const MAX_PARTICLES = 1200;
const FADE_MS = 120;

type Kind = 'card' | 'text';

interface Particle {
  x0: number;
  x1: number;
  /** Page coordinates. */
  y0: number;
  y1: number;
  start: number;
  flight: number;
  size: number;
  color: string;
}

const done = new WeakSet<Element>();
const waiting = new Set<HTMLElement>();
let particles: Particle[] = [];
let canvas: HTMLCanvasElement | undefined;
let ctx: CanvasRenderingContext2D | null = null;
let frame = 0;
let observer: IntersectionObserver | undefined;
let mutations: MutationObserver | undefined;
let started = false;
let rescanQueued = false;

function kindOf(el: Element): Kind {
  return el.getAttribute('data-reveal') === 'card' ? 'card' : 'text';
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
  el.classList.add('rv-wait');
  waiting.add(el);
  observer?.observe(el);
}

function finish(el: HTMLElement) {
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
  const kind = kindOf(el);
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
  // Safety net: never leave a block masked if animationend is lost.
  window.setTimeout(() => finish(el), delay + duration + 200);
  waiting.delete(el);
  observer?.unobserve(el);
  spawn(el, rect, kind, performance.now() + delay, duration);
}

function onIntersect(entries: IntersectionObserverEntry[]) {
  const vh = window.innerHeight;
  const ready = entries
    .filter((e) => {
      if (!e.isIntersecting || !waiting.has(e.target as HTMLElement)) return false;
      const share = e.intersectionRatio >= 0.15;
      return share || e.intersectionRect.height >= vh * 0.15;
    })
    .sort(
      (a, b) =>
        a.boundingClientRect.top - b.boundingClientRect.top ||
        a.boundingClientRect.left - b.boundingClientRect.left,
    );
  ready.forEach((entry, i) => {
    run(
      entry.target as HTMLElement,
      entry.boundingClientRect,
      i < CASCADE_MAX ? i * CASCADE_MS : 0,
    );
  });
}

/* ---------- particles ---------- */

function colorsOf(el: HTMLElement, kind: Kind): string[] {
  const style = getComputedStyle(el);
  const ink = style.color;
  if (kind === 'text') return [ink];
  const bg = style.backgroundColor;
  const accent = getComputedStyle(document.documentElement)
    .getPropertyValue('--color-accent')
    .trim();
  return [bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(bg) ? bg : ink, accent || ink, ink];
}

function easeOut(t: number): number {
  return 1 - (1 - t) ** 3;
}

function spawn(el: HTMLElement, rect: DOMRectReadOnly, kind: Kind, t0: number, duration: number) {
  const count = Math.min(
    kind === 'card' ? 160 : 50,
    Math.round(rect.width / (kind === 'card' ? 6 : 10)),
    MAX_PARTICLES - particles.length,
  );
  if (count <= 0) return;
  const colors = colorsOf(el, kind);
  const sx = window.scrollX;
  const sy = window.scrollY;
  const bottom = rect.bottom + sy;
  for (let i = 0; i < count; i += 1) {
    const start = t0 + Math.random() * duration * 0.75;
    const flight = 260 + Math.random() * 160;
    // Where the front is when this particle lands.
    const front = easeOut(Math.min(1, (start + flight - t0) / duration));
    const x1 = rect.left + sx + Math.random() * rect.width;
    particles.push({
      x0: x1 + (Math.random() - 0.5) * 16,
      x1,
      y0: bottom + 40 + Math.random() * 80,
      y1: bottom - front * rect.height,
      start,
      flight,
      size: Math.random() < 0.5 ? 2 : 3,
      color: colors[i % colors.length] ?? '#000',
    });
  }
  loop();
}

function ensureCanvas(): CanvasRenderingContext2D | null {
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'rv-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    window.addEventListener('resize', size);
    size();
  }
  return ctx;
}

function size() {
  if (!canvas) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}

function loop() {
  if (!frame) frame = requestAnimationFrame(draw);
}

function draw(now: number) {
  frame = 0;
  const c = ensureCanvas();
  if (!c || !canvas) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const sx = window.scrollX;
  const sy = window.scrollY;
  c.clearRect(0, 0, canvas.width, canvas.height);
  particles = particles.filter((p) => now < p.start + p.flight + FADE_MS);
  for (const p of particles) {
    const t = (now - p.start) / p.flight;
    if (t < 0) continue;
    const k = easeOut(Math.min(1, t));
    const fade = t > 1 ? 1 - ((t - 1) * p.flight) / FADE_MS : 1;
    const x = (p.x0 + (p.x1 - p.x0) * k - sx) * dpr;
    const y = (p.y0 + (p.y1 - p.y0) * k - sy) * dpr;
    if (y < -8 || y > canvas.height + 8) continue;
    c.globalAlpha = Math.max(0, fade);
    c.fillStyle = p.color;
    const s = Math.round(p.size * dpr);
    c.fillRect(Math.round(x), Math.round(y), s, s);
  }
  c.globalAlpha = 1;
  if (particles.length > 0) loop();
}

/* ---------- life cycle ---------- */

function stopAll() {
  waiting.forEach(finish);
  document.querySelectorAll<HTMLElement>('.rv-run').forEach(finish);
  particles = [];
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  canvas?.remove();
  canvas = undefined;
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
  if (started || isFxOff()) return;
  started = true;
  observer = new IntersectionObserver(onIntersect, {
    threshold: [0, 0.15, 0.3],
    rootMargin: '0px 0px -10% 0px',
  });
  adopt(blocks());
  // Blocks mounted later (route change, filters, a lazy section) join in.
  mutations = new MutationObserver(queueRescan);
  mutations.observe(document.getElementById('root') ?? document.body, {
    childList: true,
    subtree: true,
  });
  onFxOff(stopAll);
}
