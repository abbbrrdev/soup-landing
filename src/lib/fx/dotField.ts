import type { DotNameLayout } from './dotNameLayout';
import { canvasDpr } from './easing';
import { isStaticMode } from './staticMode';

/**
 * The company name in dots (a separate chunk, loaded when the block is near).
 * The text is drawn once into an offscreen canvas and sampled on a grid;
 * every sample becomes a 2–4px square. On first view the squares rise from
 * below into place; a pointer within ~90px pushes them away and springs pull
 * them back; a slow flicker (15 fps) keeps the name alive. The loop runs only
 * while the block is on screen; under reduced motion or in static mode it is
 * one still picture.
 */

interface DotFieldOptions {
  layout: DotNameLayout;
  fontFamily: string;
  /** Padding above and below the text, CSS px. */
  pad: number;
  /** Top and bottom colours of the gradient. */
  colors: [string, string];
  still: boolean;
}

const MAX_DOTS = 4000;
const BASE_STEP = 6;
const RADIUS = 90;
const SPRING = 0.06;
const DAMPING = 0.82;
const PUSH = 1.6;
const FLICKER_MS = 1000 / 15;
const BANDS = 8;

function mix(a: [number, number, number], b: [number, number, number], t: number): string {
  const c = a.map((v, i) => Math.round(v + ((b[i] ?? v) - v) * t));
  return `rgb(${c[0]} ${c[1]} ${c[2]})`;
}

function toRgb(ctx: CanvasRenderingContext2D, color: string): [number, number, number] {
  ctx.fillStyle = '#000';
  ctx.fillStyle = color;
  const hex = ctx.fillStyle;
  if (hex.startsWith('#') && hex.length === 7) {
    const channel = (i: number) => parseInt(hex.slice(i, i + 2), 16);
    return [channel(1), channel(3), channel(5)];
  }
  const m = hex.match(/\d+(\.\d+)?/g)?.map(Number) ?? [0, 0, 0];
  return [m[0] ?? 0, m[1] ?? 0, m[2] ?? 0];
}

/** Starts the field on `canvas` (sized by its CSS box); returns a stop function. */
export function startDotField(canvas: HTMLCanvasElement, options: DotFieldOptions): () => void {
  const { layout, fontFamily, pad, colors } = options;
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => undefined;
  const width = canvas.clientWidth;
  const height = layout.height + pad * 2;
  const dpr = canvasDpr();
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);

  // 1. The text, once, offscreen.
  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.round(width));
  off.height = Math.max(1, Math.round(height));
  const octx = off.getContext('2d', { willReadFrequently: true });
  if (!octx) return () => undefined;
  octx.font = `700 ${layout.fontSize}px ${fontFamily}`;
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  octx.fillStyle = '#000';
  layout.lines.forEach((line, i) => {
    octx.fillText(line, width / 2, pad + layout.lineHeight * (i + 0.5));
  });
  const pixels = octx.getImageData(0, 0, off.width, off.height).data;
  const inked = (x: number, y: number) => (pixels[(y * off.width + x) * 4 + 3] ?? 0) > 128;

  // 2. Grid samples: 6px, finer for a small name (a long name on a phone must
  // stay readable), coarser for a big one, so there are never more than MAX_DOTS.
  let step = Math.max(2, Math.min(BASE_STEP, Math.round(layout.fontSize / 16)));
  let homes: number[] = [];
  for (;;) {
    homes = [];
    for (let y = Math.floor(step / 2); y < off.height; y += step) {
      for (let x = Math.floor(step / 2); x < off.width; x += step) {
        if (inked(x, y)) homes.push(x, y);
      }
    }
    if (homes.length / 2 <= MAX_DOTS) break;
    step += 1;
  }
  const n = homes.length / 2;
  const hx = new Float32Array(n);
  const hy = new Float32Array(n);
  const x = new Float32Array(n);
  const y = new Float32Array(n);
  const vx = new Float32Array(n);
  const vy = new Float32Array(n);
  const size = new Uint8Array(n);
  const bright = new Float32Array(n);
  const delay = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    hx[i] = homes[i * 2] ?? 0;
    hy[i] = homes[i * 2 + 1] ?? 0;
    size[i] = Math.min(step, 2 + Math.floor(Math.random() * Math.min(3, step - 1)));
    bright[i] = 0.55 + Math.random() * 0.45;
    x[i] = hx[i] ?? 0;
    y[i] = options.still ? (hy[i] ?? 0) : height + 20 + Math.random() * 80;
    delay[i] = Math.random() * 500;
  }

  const top = toRgb(ctx, colors[0]);
  const bottom = toRgb(ctx, colors[1]);
  const bandColor = Array.from({ length: BANDS }, (_, b) => mix(top, bottom, b / (BANDS - 1)));

  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    for (let b = 0; b < BANDS; b += 1) {
      ctx.fillStyle = bandColor[b] ?? '#000';
      for (let i = 0; i < n; i += 1) {
        const band = Math.min(BANDS - 1, Math.floor(((hy[i] ?? 0) / height) * BANDS));
        if (band !== b) continue;
        ctx.globalAlpha = bright[i] ?? 1;
        const s = size[i] ?? 2;
        ctx.fillRect(Math.round((x[i] ?? 0) - s / 2), Math.round((y[i] ?? 0) - s / 2), s, s);
      }
    }
    ctx.globalAlpha = 1;
  };

  if (options.still || isStaticMode()) {
    draw();
    return () => undefined;
  }

  // 3. Motion.
  let pointer: { x: number; y: number } | undefined;
  let visible = false;
  let frame = 0;
  let lastFlicker = 0;
  const start = performance.now();
  let moving = true;

  const tick = (now: number) => {
    frame = 0;
    if (!visible || isStaticMode()) {
      if (isStaticMode()) {
        for (let i = 0; i < n; i += 1) {
          x[i] = hx[i] ?? 0;
          y[i] = hy[i] ?? 0;
        }
        draw();
      }
      return;
    }
    const t = now - start;
    let energy = 0;
    for (let i = 0; i < n; i += 1) {
      if (t < (delay[i] ?? 0)) {
        energy += 1;
        continue;
      }
      let ax = ((hx[i] ?? 0) - (x[i] ?? 0)) * SPRING;
      let ay = ((hy[i] ?? 0) - (y[i] ?? 0)) * SPRING;
      if (pointer) {
        const dx = (x[i] ?? 0) - pointer.x;
        const dy = (y[i] ?? 0) - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < RADIUS * RADIUS && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const f = ((RADIUS - d) / RADIUS) * PUSH;
          ax += (dx / d) * f;
          ay += (dy / d) * f;
        }
      }
      vx[i] = ((vx[i] ?? 0) + ax) * DAMPING;
      vy[i] = ((vy[i] ?? 0) + ay) * DAMPING;
      x[i] = (x[i] ?? 0) + (vx[i] ?? 0);
      y[i] = (y[i] ?? 0) + (vy[i] ?? 0);
      energy += Math.abs(vx[i] ?? 0) + Math.abs(vy[i] ?? 0);
    }
    moving = energy > n * 0.01 || Boolean(pointer);
    if (now - lastFlicker > FLICKER_MS) {
      lastFlicker = now;
      for (let k = 0; k < n / 40; k += 1) {
        const i = Math.floor(Math.random() * n);
        bright[i] = 0.5 + Math.random() * 0.5;
      }
    }
    draw();
    schedule();
  };

  /** Full rate while dots move; at rest only the 15 fps flicker. */
  let idleTimer = 0;
  const schedule = () => {
    if (frame || idleTimer || !visible || document.hidden) return;
    if (moving) frame = requestAnimationFrame(tick);
    else
      idleTimer = window.setTimeout(() => {
        idleTimer = 0;
        frame = requestAnimationFrame(tick);
      }, FLICKER_MS);
  };

  const io = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
    if (visible) schedule();
  });
  io.observe(canvas);
  // A hidden tab: the loop stops (no idle timer either) and resumes on return.
  const onVisibility = () => schedule();
  document.addEventListener('visibilitychange', onVisibility);

  const onMove = (event: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - r.left, y: event.clientY - r.top };
    moving = true;
    schedule();
  };
  const onLeave = () => {
    pointer = undefined;
  };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointercancel', onLeave);

  draw();
  return () => {
    io.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    if (frame) cancelAnimationFrame(frame);
    window.clearTimeout(idleTimer);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerleave', onLeave);
    canvas.removeEventListener('pointercancel', onLeave);
  };
}
