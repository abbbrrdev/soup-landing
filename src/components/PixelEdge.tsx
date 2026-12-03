import { useEffect, useRef } from 'react';

import { type DissolveBand, drawDissolve } from '../lib/fx/dissolve';
import { canvasDpr } from '../lib/fx/easing';
import { useLiteMode } from '../lib/fx/liteMode';
import { GRAIN_TILE, loadPaperGrain, paperGrainNow } from '../lib/fx/paperGrain';
import { useStaticMode } from '../lib/fx/staticMode';
import { THEME_SWITCHED } from '../lib/fx/themeTransition';
import { useReducedMotion } from '../lib/useReducedMotion';
import { useIsDark } from '../lib/useTheme';

import styles from './PixelEdge.module.css';

/**
 * Pixel edge between two scenes (hero → paper, paper → night, night → paper),
 * drawn with lib/fx/dissolve. The fill is the colour of the scene below.
 *
 * - `scroll="leave"`: the parent (the hero) scrolls away (progress = how far it
 *   has left the top of the viewport); the band grows upwards and past 0.2 a
 *   few cells take a colour of the scene ("pixel dust").
 * - `scroll="enter"`: the edge rises through the viewport (progress = how far
 *   it has come up from the bottom); the scene below grows into the one above.
 * - no `scroll`, or reduced motion: a still edge.
 * - static mode (lib/fx/staticMode) and lite mode (lib/fx/liteMode): frozen
 *   at the final state, the hero whole.
 *
 * Redrawn only when the progress, the size or the theme changes, and only
 * while on screen.
 *
 * `grain`: the scene below is the page itself; its paper grain is laid over
 * the painted cells, so the fill and the page are one surface (no flat band
 * where the edge ends, which shows most in the dark theme).
 */

/** Grass and flower colours of the hero scene, for the dust. */
const DUST = {
  day: ['#5f9e35', '#86b94a', '#e8c547', '#9b7bd4'],
  night: ['#2f5a3c', '#45744f', '#c7ac4c', '#6a59a6'],
};

/**
 * The fill as a colour, read at the moment of drawing. A `var(--token)` fill is
 * read from the custom property itself: unlike the element's `color`, it never
 * animates, so a theme switch's colour cross-fade (.theme-fade) cannot hand the
 * canvas the old theme's colour at the first frame of the fade.
 */
function resolveFill(wrap: HTMLElement, fill: string): string {
  const style = getComputedStyle(wrap);
  const token = /^var\(\s*(--[\w-]+)\s*\)$/.exec(fill.trim())?.[1];
  const value = token ? style.getPropertyValue(token).trim() : '';
  return value || style.color;
}

interface PixelEdgeProps {
  /** Colour of the scene below the edge, as a CSS value (usually a token). */
  fill: string;
  className?: string | undefined;
  scroll?: 'leave' | 'enter' | undefined;
  /** The scene below is the page: paint its paper grain over the fill. */
  grain?: boolean | undefined;
}

export function PixelEdge({ fill, className, scroll, grain = false }: PixelEdgeProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dark = useIsDark();
  const reduced = useReducedMotion();
  // Lite mode: the still edge of static mode, no redrawing on scroll.
  const lite = useLiteMode();
  const frozen = useStaticMode() || lite;
  const mode = reduced ? undefined : scroll;

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!wrap || !canvas || !ctx) return;

    let lastProgress = -1;
    let frame = 0;
    let inView = true;
    let alive = true;
    const dust = mode === 'leave' ? DUST[dark ? 'night' : 'day'] : undefined;

    const progressNow = (): number => {
      // Frozen: the hero whole (0), a scene edge fully grown (1).
      if (frozen) return mode === 'enter' ? 1 : 0;
      if (mode === 'leave') {
        const host = wrap.parentElement;
        if (!host) return 0;
        const r = host.getBoundingClientRect();
        // The hero entirely in the viewport (a very tall one too) is whole.
        if (r.top >= 0 && r.bottom <= window.innerHeight) return 0;
        return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
      }
      if (mode === 'enter') {
        const r = wrap.getBoundingClientRect();
        const vh = window.innerHeight || 1;
        // 0 when the edge's bottom touches the bottom of the viewport, 1 at 35% from the top.
        return Math.min(1, Math.max(0, (vh - r.bottom) / (vh * 0.65)));
      }
      return 0;
    };

    const bandFor = (progress: number, h: number): DissolveBand => {
      if (mode === 'leave') {
        // The hero's own band is ~1/3 of its height.
        const span = (wrap.parentElement?.getBoundingClientRect().height ?? h) * 0.33;
        return { base: 3 + progress * span * 1.15, band: 44 + progress * span };
      }
      if (mode === 'enter') {
        return { base: 3 + progress * h * 0.35, band: h * (0.45 + progress * 0.2) };
      }
      return { base: 3, band: h - 3 };
    };

    const textureNow = () => {
      const image = grain ? paperGrainNow() : null;
      if (!image) return undefined;
      // Where the edge sits in the root's tiling (both rects move together on scroll).
      const r = wrap.getBoundingClientRect();
      const b = document.documentElement.getBoundingClientRect();
      return { image, size: GRAIN_TILE, offsetX: r.left - b.left, offsetY: r.top - b.top };
    };

    const draw = (progress: number) => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      drawDissolve(ctx, {
        texture: textureNow(),
        width: w,
        height: h,
        dpr: canvasDpr(),
        cell: window.matchMedia('(max-width: 1023px)').matches ? 3 : 4,
        color: resolveFill(wrap, fill),
        dust: dust && progress > 0.2 ? dust : undefined,
        ...bandFor(progress, h),
      });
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
    if (grain && !paperGrainNow()) {
      void loadPaperGrain().then((image) => {
        if (alive && image) draw(Math.max(0, lastProgress));
      });
    }

    // A scene edge redraws at the same progress on resize: only scrolling
    // moves it. The hero's edge is measured again (see progressNow).
    const resize = new ResizeObserver(() =>
      draw(mode === 'leave' ? (inView ? progressNow() : 0) : Math.max(0, lastProgress)),
    );
    resize.observe(wrap);

    // Once a theme switch is over, drawn again with the settled colours.
    const settled = () => draw(Math.max(0, lastProgress));
    window.addEventListener(THEME_SWITCHED, settled);

    let io: IntersectionObserver | undefined;
    if (mode && !frozen) {
      window.addEventListener('scroll', schedule, { passive: true });
      if (mode === 'leave') {
        // More than a screen away, nobody sees the hero: it is drawn whole, so
        // a screenshot of the whole page taken after a scroll shows the scene
        // intact. It is redrawn at its real progress a screen before it comes
        // back into view.
        const host = wrap.parentElement ?? wrap;
        io = new IntersectionObserver(
          ([entry]) => {
            inView = Boolean(entry?.isIntersecting);
            if (inView) schedule();
            else draw(0);
          },
          { rootMargin: '100% 0px 100% 0px' },
        );
        io.observe(host);
      } else {
        io = new IntersectionObserver(([entry]) => {
          inView = Boolean(entry?.isIntersecting);
          if (inView) schedule();
        });
        io.observe(wrap);
      }
    }

    return () => {
      alive = false;
      resize.disconnect();
      io?.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener(THEME_SWITCHED, settled);
      if (frame) window.cancelAnimationFrame(frame);
    };
    // `dark`: a theme switch changes the colours, so everything is redrawn
    // (the colour itself is read again on every draw, see resolveFill).
  }, [mode, dark, fill, frozen, grain]);

  return (
    <div
      ref={wrapRef}
      className={[styles.edge, className].filter(Boolean).join(' ')}
      style={{ color: fill }}
      aria-hidden="true"
      data-edge=""
    >
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
