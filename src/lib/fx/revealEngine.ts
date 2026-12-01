import { isFxOff, onFxOff } from './fxOff';
import { drawDissolve } from './dissolve';
import { GRAIN_TILE, loadPaperGrain, paperGrainNow } from './paperGrain';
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
 * - Pictures (data-reveal="image") assemble with the pixel dissolve of the
 *   scene edges instead (lib/fx/dissolve, the same drawing): a canvas over
 *   the picture is filled with what is behind it (the page, grain included)
 *   and that cover dissolves away from the bottom up. No particles.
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
const IMAGE_MS = 850;

type Kind = 'card' | 'text' | 'image';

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
  const value = el.getAttribute('data-reveal');
  return value === 'card' || value === 'image' ? value : 'text';
}

/* ---------- pictures: a dissolving cover ---------- */

interface Cover {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  color: string;
  grain: boolean;
  start: number;
}

const covers = new Map<HTMLElement, Cover>();

/** What is painted right behind the element: the nearest opaque background, else the page. */
function backdropOf(el: HTMLElement): { color: string; grain: boolean } {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const bg = getComputedStyle(p).backgroundColor;
    if (bg && !/rgba\([^)]*,\s*0\)|transparent/.test(bg)) {
      return { color: bg, grain: p === document.documentElement };
    }
  }
  return { color: getComputedStyle(document.documentElement).backgroundColor, grain: true };
}

/** Progress 0 (whole cover) → 1 (gone). The canvas is flipped, so the cover recedes upwards. */
function paintCover(el: HTMLElement, cover: Cover, progress: number) {
  const w = el.clientWidth;
  const h = el.clientHeight;
  const band = Math.max(40, h * 0.4);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const image = cover.grain ? paperGrainNow() : null;
  let texture;
  if (image) {
    const r = el.getBoundingClientRect();
    const b = document.documentElement.getBoundingClientRect();
    // The canvas is flipped (CSS), so the grain is mirrored: same paper, other phase.
    texture = { image, size: GRAIN_TILE, offsetX: r.left - b.left, offsetY: r.top - b.top };
  }
  // The cover is the "scene below" of a dissolve drawn from the top edge:
  // solid down to `base`, scattered for `band` more.
  const base = (1 - progress) * (h + band) - band;
  drawDissolve(cover.ctx, {
    width: w,
    height: h,
    dpr,
    cell: window.matchMedia('(max-width: 1023px)').matches ? 3 : 4,
    color: cover.color,
    base: Math.max(0, base),
    band: base < 0 ? Math.max(0, band + base) : band,
    texture,
  });
}

function addCover(el: HTMLElement) {
  if (covers.has(el)) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'rv-cover';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  if (getComputedStyle(el).position === 'static') el.classList.add('rv-host');
  el.appendChild(canvas);
  const cover = { canvas, ctx, ...backdropOf(el), start: 0 };
  covers.set(el, cover);
  paintCover(el, cover, 0);
  if (cover.grain && !paperGrainNow()) {
    void loadPaperGrain().then(() => {
      if (covers.get(el) === cover && !cover.start) paintCover(el, cover, 0);
    });
  }
}

function removeCover(el: HTMLElement) {
  const cover = covers.get(el);
  if (!cover) return;
  cover.canvas.remove();
  el.classList.remove('rv-host');
  covers.delete(el);
}

function runCover(el: HTMLElement, delay: number) {
  const cover = covers.get(el);
  if (!cover) return;
  cover.start = performance.now() + delay;
  const step = (now: number) => {
    if (covers.get(el) !== cover) return;
    const t = Math.max(0, (now - cover.start) / IMAGE_MS);
    if (t >= 1) {
      finish(el);
      return;
    }
    paintCover(el, cover, easeOut(t));
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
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
  const kind = kindOf(el);
  if (kind === 'image') {
    waiting.delete(el);
    observer?.unobserve(el);
    runCover(el, delay);
    // Safety net: never leave a picture covered.
    window.setTimeout(() => finish(el), delay + IMAGE_MS + 300);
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
  [...covers.keys()].forEach(finish);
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

/**
 * The hero's text right after the opening animation: the given blocks are
 * hidden and assemble at once (no input needed), quickly and in a short
 * cascade, with the same mask and particles as every other block. Effects
 * switching off finishes them.
 */
export function assembleNow(elements: HTMLElement[], cascade = 40): void {
  if (isFxOff()) return;
  elements.forEach((el) => {
    done.add(el);
    el.classList.add('rv-wait');
  });
  elements.forEach((el, i) => {
    run(el, el.getBoundingClientRect(), i * cascade);
  });
  const off = onFxOff(() => {
    elements.forEach(finish);
    off();
  });
}

/** Ends the hero's assembly at once (the visitor skipped the opening). */
export function finishNow(elements: HTMLElement[]): void {
  elements.forEach(finish);
}
