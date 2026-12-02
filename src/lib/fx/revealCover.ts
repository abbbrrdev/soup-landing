import { drawDissolve } from './dissolve';
import { canvasDpr, easeOut } from './easing';
import { GRAIN_TILE, loadPaperGrain, paperGrainNow } from './paperGrain';
import { THEME_SWITCHED } from './themeTransition';

/**
 * Pictures (data-reveal="image") assemble with the pixel dissolve of the
 * scene edges (lib/fx/dissolve, the same drawing): a canvas over the picture
 * is filled with what is behind it — the page, grain included — and that
 * cover dissolves away from the bottom up.
 */

const COVER_MS = 850;
/** The scattered band: 40% of the picture, at least 40px. */
const BAND_SHARE = 0.4;
const BAND_MIN_PX = 40;
const PHONE_CELL_PX = 3;
const CELL_PX = 4;

interface Cover {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  color: string;
  grain: boolean;
  start: number;
}

const covers = new Map<HTMLElement, Cover>();

/*
 * A cover's colour is what is behind the picture in the current theme. A cover
 * can wait for its reveal across a theme switch, and one added during the
 * switch's colour cross-fade reads a colour half way: once the page shows only
 * the new theme, every cover takes its colour again (and a waiting one is
 * repainted), so no cover keeps the other theme's colour.
 */
let watchingTheme = false;
function watchTheme(): void {
  if (watchingTheme || typeof window === 'undefined') return;
  watchingTheme = true;
  const refresh = () => {
    for (const [el, cover] of covers) {
      Object.assign(cover, backdropOf(el));
      if (!cover.start) paint(el, cover, 0);
    }
  };
  // The end of an animated switch, and any other change of the attribute
  // (a switch without animation, the system theme).
  window.addEventListener(THEME_SWITCHED, refresh);
  new MutationObserver(refresh).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
}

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
function paint(el: HTMLElement, cover: Cover, progress: number) {
  const w = el.clientWidth;
  const h = el.clientHeight;
  const band = Math.max(BAND_MIN_PX, h * BAND_SHARE);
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
    dpr: canvasDpr(),
    cell: window.matchMedia('(max-width: 1023px)').matches ? PHONE_CELL_PX : CELL_PX,
    color: cover.color,
    base: Math.max(0, base),
    band: base < 0 ? Math.max(0, band + base) : band,
    texture,
  });
}

/** Covers the picture with what is behind it, until runCover. */
export function addCover(el: HTMLElement): void {
  if (covers.has(el)) return;
  watchTheme();
  const canvas = document.createElement('canvas');
  canvas.className = 'rv-cover';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  if (getComputedStyle(el).position === 'static') el.classList.add('rv-host');
  el.appendChild(canvas);
  const cover = { canvas, ctx, ...backdropOf(el), start: 0 };
  covers.set(el, cover);
  paint(el, cover, 0);
  if (cover.grain && !paperGrainNow()) {
    void loadPaperGrain().then(() => {
      if (covers.get(el) === cover && !cover.start) paint(el, cover, 0);
    });
  }
}

export function removeCover(el: HTMLElement): void {
  const cover = covers.get(el);
  if (!cover) return;
  cover.canvas.remove();
  el.classList.remove('rv-host');
  covers.delete(el);
}

/** Dissolves the cover after `delay` ms; `done` runs when it is gone. */
export function runCover(el: HTMLElement, delay: number, done: () => void): void {
  const cover = covers.get(el);
  if (!cover) return;
  cover.start = performance.now() + delay;
  const step = (now: number) => {
    if (covers.get(el) !== cover) return;
    const t = Math.max(0, (now - cover.start) / COVER_MS);
    if (t >= 1) {
      done();
      return;
    }
    paint(el, cover, easeOut(t));
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  // Safety net: never leave a picture covered.
  window.setTimeout(done, delay + COVER_MS + 300);
}

export function coveredElements(): HTMLElement[] {
  return [...covers.keys()];
}
