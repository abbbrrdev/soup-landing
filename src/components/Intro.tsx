import { useEffect, useRef, useState } from 'react';

import { drawDissolve } from '../lib/fx/dissolve';
import { canvasDpr, easeOut } from '../lib/fx/easing';
import { GRAIN_TILE, loadPaperGrain, paperGrainNow } from '../lib/fx/paperGrain';
import { onStaticMode } from '../lib/fx/staticMode';
import { markIntroSeen } from '../lib/intro';

import styles from './Intro.module.css';

/**
 * Opening animation, once per visit (lib/intro decides): over the page, which
 * is already rendered underneath, pixels fly in and form the site's neutral
 * mark (the four squares of the nav, never a logo from the data) and the
 * company name. The cover then dissolves like a scene edge (lib/fx/dissolve)
 * while the name scatters, and the hero's text assembles (revealEngine).
 *
 * Limits: 0.8s in all; it stops catching the pointer after 300ms; a click or a
 * key skips it; static mode (lib/fx/staticMode) removes it at once.
 * Decorative: aria-hidden, the page under it is complete and readable.
 */

const GATHER_MS = 350;
const HOLD_MS = 120;
const OUT_MS = 330;
const TOTAL_MS = GATHER_MS + HOLD_MS + OUT_MS;
const POINTER_MS = 300;
const MAX_PARTICLES = 1400;

interface Particle {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  delay: number;
  color: string;
  /** Scatter direction when the cover dissolves. */
  vx: number;
  vy: number;
}

interface Props {
  name: string;
  /** The hero's text blocks, to assemble when the cover starts to go. */
  heroText: () => HTMLElement[];
  onDone: () => void;
}

interface Cell {
  x: number;
  y: number;
  color: string;
}

/** Cells of the mark + name, centred on the screen, as target points. */
function layout(
  name: string,
  w: number,
  h: number,
  ink: string,
  accent: string,
): { cells: Cell[]; cell: number } {
  const probe = document.createElement('canvas').getContext('2d');
  if (!probe) return { cells: [], cell: 4 };
  const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
  let size = Math.min(w * 0.11, 112);
  const font = (s: number) => `600 ${s}px ${family}`;
  probe.font = font(size);
  const gap = () => size * 0.35;
  const markSize = () => size * 0.62;
  const widthAt = () => markSize() + gap() + probe.measureText(name).width;
  // Fit in 86% of the width, down to a readable minimum.
  while (widthAt() > w * 0.86 && size > 16) {
    size *= 0.9;
    probe.font = font(size);
  }
  const textW = Math.min(probe.measureText(name).width, w * 0.86 - markSize() - gap());
  const total = markSize() + gap() + textW;
  const left = (w - total) / 2;
  const mid = h / 2;
  let cell = Math.max(3, Math.round(size / 16));

  // The name, drawn once and sampled on the cell grid.
  const cw = Math.ceil(textW) + 4;
  const ch = Math.ceil(size * 1.4);
  const text = document.createElement('canvas');
  text.width = cw;
  text.height = ch;
  const tctx = text.getContext('2d');
  const cells: { x: number; y: number; color: string }[] = [];
  if (tctx) {
    tctx.font = font(size);
    tctx.textBaseline = 'middle';
    tctx.fillStyle = '#000';
    tctx.fillText(name, 0, ch / 2, textW);
    const data = tctx.getImageData(0, 0, cw, ch).data;
    const sample = (step: number) => {
      const out: { x: number; y: number; color: string }[] = [];
      for (let y = 0; y < ch; y += step) {
        for (let x = 0; x < cw; x += step) {
          if ((data[(y * cw + x) * 4 + 3] ?? 0) > 120) {
            out.push({ x: left + markSize() + gap() + x, y: mid - ch / 2 + y, color: ink });
          }
        }
      }
      return out;
    };
    let found = sample(cell);
    while (found.length > MAX_PARTICLES - 200 && cell < 12) {
      cell += 1;
      found = sample(cell);
    }
    cells.push(...found);
  }

  // The mark: four squares, the last one in the accent colour.
  const m = markSize();
  const sq = m * 0.44;
  const top = mid - m / 2;
  const squares = [
    [0, 0, ink],
    [m - sq, 0, ink],
    [0, m - sq, ink],
    [m - sq, m - sq, accent],
  ] as const;
  for (const [dx, dy, color] of squares) {
    for (let y = 0; y < sq - cell / 2; y += cell) {
      for (let x = 0; x < sq - cell / 2; x += cell) {
        cells.push({ x: left + dx + x, y: top + dy + y, color });
      }
    }
  }
  return { cells, cell };
}

export function Intro({ name, heroText, onDone }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The animation plays once, with what it started with: the props are read
  // through a ref, so the effect below depends on nothing and never restarts.
  const props = useRef({ name, heroText, onDone });
  props.current = { name, heroText, onDone };
  const [passThrough, setPassThrough] = useState(false);

  useEffect(() => {
    const { name, heroText, onDone } = props.current;
    markIntroSeen();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) {
      onDone();
      return;
    }
    const root = getComputedStyle(document.documentElement);
    const bg = root.backgroundColor || '#f7f4ee';
    const ink = root.getPropertyValue('--color-ink').trim() || '#1c1a15';
    const accent = root.getPropertyValue('--color-accent').trim() || '#b5481f';
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = canvasDpr();
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    void loadPaperGrain();

    const { cells, cell } = layout(name, w, h, ink, accent);
    const particles: Particle[] = cells.map((c) => {
      // From below and the sides, like the blocks' particles: they rise into place.
      const angle = Math.PI * (0.15 + Math.random() * 0.7);
      const dist = 0.35 * Math.max(w, h) + Math.random() * 0.4 * Math.max(w, h);
      return {
        x1: c.x,
        y1: c.y,
        x0: c.x + Math.cos(angle) * dist * (Math.random() < 0.5 ? -1 : 1),
        y0: c.y + Math.sin(angle) * dist,
        delay: Math.random() * GATHER_MS * 0.45,
        color: c.color,
        vx: (Math.random() - 0.5) * 60,
        vy: -40 - Math.random() * 120,
      };
    });

    // The hero's text assembles as the cover goes; its engine is fetched now.
    const engine = import('../lib/fx/revealEngine').catch(() => undefined);
    let textStarted = false;
    let finished = false;
    let frame = 0;
    const t0 = performance.now();

    const finish = (skipped: boolean) => {
      if (finished) return;
      finished = true;
      if (frame) cancelAnimationFrame(frame);
      if (skipped) {
        void engine.then((e) => e?.finishNow(heroText()));
      }
      onDone();
    };

    const texture = () => {
      const image = paperGrainNow();
      return image ? { image, size: GRAIN_TILE, offsetX: 0, offsetY: 0 } : undefined;
    };

    const drawParticles = (now: number, scatter: number) => {
      const s = Math.max(1, Math.round((cell - 1) * dpr));
      for (const p of particles) {
        const t = Math.min(1, Math.max(0, (now - t0 - p.delay) / (GATHER_MS - p.delay)));
        if (t <= 0) continue;
        const k = easeOut(t);
        let x = p.x0 + (p.x1 - p.x0) * k;
        let y = p.y0 + (p.y1 - p.y0) * k;
        if (scatter > 0) {
          x += p.vx * scatter;
          y += p.vy * scatter;
          ctx.globalAlpha = Math.max(0, 1 - scatter * 1.3);
        } else {
          ctx.globalAlpha = Math.min(1, t * 2);
        }
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(x * dpr), Math.round(y * dpr), s, s);
      }
      ctx.globalAlpha = 1;
    };

    const draw = (now: number) => {
      frame = 0;
      const elapsed = now - t0;
      if (elapsed >= TOTAL_MS) {
        finish(false);
        return;
      }
      const out = Math.max(0, (elapsed - GATHER_MS - HOLD_MS) / OUT_MS);
      if (out > 0 && !textStarted) {
        textStarted = true;
        void engine.then((e) => e?.assembleNow(heroText()));
      }
      // The cover: whole until the name is formed, then dissolving from the top
      // (the sky first), the way the hero's own edge does.
      const band = h * 0.45;
      const base = (1 - easeOut(out)) * (h + band) - band;
      drawDissolve(ctx, {
        width: w,
        height: h,
        dpr,
        cell: w < 1024 ? 6 : 8,
        color: bg,
        base: Math.max(0, base),
        band: base < 0 ? Math.max(0, band + base) : band,
        texture: texture(),
      });
      drawParticles(now, out);
      // Opaque from the first paint by CSS; from now on the canvas itself is the cover.
      canvas.dataset.drawn = '';
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    const pointerTimer = window.setTimeout(() => setPassThrough(true), POINTER_MS);
    const skip = () => finish(true);
    window.addEventListener('pointerdown', skip, { once: true });
    window.addEventListener('keydown', skip, { once: true });
    const offFx = onStaticMode(skip);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.clearTimeout(pointerTimer);
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip);
      offFx();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={styles.intro}
      data-intro=""
      data-pass={passThrough ? '' : undefined}
      aria-hidden="true"
    />
  );
}
