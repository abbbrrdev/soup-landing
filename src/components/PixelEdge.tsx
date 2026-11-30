import { useEffect, useRef } from 'react';
import { useIsDark } from '../lib/useTheme';
import { useReducedMotion } from '../lib/useReducedMotion';
import styles from './PixelEdge.module.css';

/**
 * Pixel edge between a "sky" and the page, drawn on one canvas.
 *
 * Every cell has its own stable random value; it takes the page colour when
 * that value is below a density that eases (smoothstep) from solid at the
 * bottom to nothing higher up. No dither pattern and no rows of steps: just
 * scattered pixels, denser towards the page.
 *
 * With `scroll`, the solid base and the width of the scattered band grow as the
 * hero scrolls away (progress 0 → 1), and past 0.2 a few cells in the band take
 * a colour of the scene instead ("pixel dust"). Without it, or under reduced
 * motion, it is a still edge. Redrawn only when the progress, the size or the
 * theme changes, and only while on screen.
 */

/** Stable hash of a cell in [0, 1). */
function hash(x: number, y: number, salt = 0): number {
  let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(salt, 83492791)) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Grass and flower colours of the scene, for the dust. */
const DUST = {
  day: ['#5f9e35', '#86b94a', '#e8c547', '#9b7bd4'],
  night: ['#2f5a3c', '#45744f', '#c7ac4c', '#6a59a6'],
};
const DUST_SHARE = 0.07;

interface PixelEdgeProps {
  /** Colour of the section below the edge, as a CSS value (usually a token). */
  fill: string;
  className?: string | undefined;
  /** Dissolve upwards as the parent (the hero) scrolls away. */
  scroll?: boolean | undefined;
}

export function PixelEdge({ fill, className, scroll }: PixelEdgeProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dark = useIsDark();
  const reduced = useReducedMotion();
  const live = Boolean(scroll) && !reduced;

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!wrap || !canvas || !ctx) return;

    let lastProgress = -1;
    let frame = 0;
    let inView = true;
    const color = getComputedStyle(wrap).color;
    const dust = DUST[dark ? 'night' : 'day'];

    const host = () => wrap.parentElement;

    const progressNow = () => {
      const h = host();
      if (!live || !h) return 0;
      const r = h.getBoundingClientRect();
      return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
    };

    const draw = (progress: number) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const cell = window.matchMedia('(max-width: 1023px)').matches ? 3 : 4;
      const px = cell * dpr;
      const cols = Math.ceil(w / cell);
      const bottom = canvas.height;

      // In CSS px from the bottom: a solid base, then a band where the density
      // eases from 1 to 0. Both grow with the progress. The hero's own band is
      // ~1/3 of its height; a still edge uses its whole (small) box.
      const heroHeight = live ? (host()?.getBoundingClientRect().height ?? h) : h;
      const span = live ? heroHeight * 0.33 : h;
      const base = live ? 3 + progress * span * 1.15 : 3;
      const band = live ? 44 + progress * span : h - 3;
      const rows = Math.ceil(Math.min(h, base + band) / cell);
      const dustOn = live && progress > 0.2;

      let current = '';
      for (let r = 0; r < rows; r += 1) {
        const density = 1 - smoothstep(base, base + band, (r + 0.5) * cell);
        if (density <= 0) break;
        const y = Math.round(bottom - (r + 1) * px);
        for (let c = 0; c < cols; c += 1) {
          if (hash(c, r) >= density) continue;
          let paint = color;
          if (dustOn && density < 0.85) {
            const d = hash(c, r, 7);
            if (d < DUST_SHARE) paint = dust[Math.floor((d / DUST_SHARE) * dust.length)] ?? color;
          }
          if (paint !== current) {
            ctx.fillStyle = paint;
            current = paint;
          }
          ctx.fillRect(Math.round(c * px), y, Math.ceil(px), Math.ceil(px));
        }
      }
      lastProgress = progress;
    };

    const update = () => {
      frame = 0;
      const p = progressNow();
      if (Math.abs(p - lastProgress) > 0.001) draw(p);
    };

    const schedule = () => {
      if (!frame && inView) frame = window.requestAnimationFrame(update);
    };

    draw(progressNow());

    const resize = new ResizeObserver(() => draw(progressNow()));
    resize.observe(wrap);

    let io: IntersectionObserver | undefined;
    if (live) {
      window.addEventListener('scroll', schedule, { passive: true });
      io = new IntersectionObserver(([entry]) => {
        inView = Boolean(entry?.isIntersecting);
        if (inView) schedule();
      });
      io.observe(wrap);
    }

    return () => {
      resize.disconnect();
      io?.disconnect();
      window.removeEventListener('scroll', schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
    // `dark`: a theme switch changes the colours, so everything is redrawn.
  }, [live, dark, fill]);

  return (
    <div
      ref={wrapRef}
      className={[styles.edge, className].filter(Boolean).join(' ')}
      style={{ color: fill }}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
