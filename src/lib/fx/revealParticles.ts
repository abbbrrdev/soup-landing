import { canvasDpr, easeOut } from './easing';

/**
 * The particles of a block assembling: 2–3px squares rising from below the
 * block to its front line, fading out there. One fixed canvas for the whole
 * page; the loop runs only while particles are alive, and nothing in it reads
 * layout (particles live in page coordinates).
 */

export type ParticleKind = 'card' | 'text';

const MAX_PARTICLES = 1200;
const FADE_MS = 120;
const FLIGHT_MIN_MS = 260;
const FLIGHT_SPREAD_MS = 160;
/** Particles start 40–120px below the block. */
const RISE_FROM_PX = 40;
const RISE_SPREAD_PX = 80;
const DRIFT_PX = 16;
/** Off-screen margin before a particle is skipped. */
const CULL_PX = 8;

interface Particle {
  /** Page coordinates. */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  start: number;
  flight: number;
  size: number;
  color: string;
}

let particles: Particle[] = [];
let canvas: HTMLCanvasElement | undefined;
let ctx: CanvasRenderingContext2D | null = null;
let frame = 0;

function isPainted(color: string): boolean {
  return Boolean(color) && !/rgba\(0, 0, 0, 0\)|transparent/.test(color);
}

/** Text gives its ink; a card its fill, the accent and its ink. */
function colorsOf(el: HTMLElement, kind: ParticleKind): string[] {
  const style = getComputedStyle(el);
  const ink = style.color;
  if (kind === 'text') return [ink];
  const accent = getComputedStyle(document.documentElement)
    .getPropertyValue('--color-accent')
    .trim();
  return [isPainted(style.backgroundColor) ? style.backgroundColor : ink, accent || ink, ink];
}

/** Particles for one block whose front moves over `duration` from `t0` (ms, performance.now). */
export function spawnParticles(
  el: HTMLElement,
  rect: DOMRectReadOnly,
  kind: ParticleKind,
  t0: number,
  duration: number,
): void {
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
    const flight = FLIGHT_MIN_MS + Math.random() * FLIGHT_SPREAD_MS;
    // Where the front is when this particle lands.
    const front = easeOut(Math.min(1, (start + flight - t0) / duration));
    const x1 = rect.left + sx + Math.random() * rect.width;
    particles.push({
      x0: x1 + (Math.random() - 0.5) * DRIFT_PX,
      x1,
      y0: bottom + RISE_FROM_PX + Math.random() * RISE_SPREAD_PX,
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
  const dpr = canvasDpr();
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
  const dpr = canvasDpr();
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
    if (y < -CULL_PX || y > canvas.height + CULL_PX) continue;
    c.globalAlpha = Math.max(0, fade);
    c.fillStyle = p.color;
    const s = Math.round(p.size * dpr);
    c.fillRect(Math.round(x), Math.round(y), s, s);
  }
  c.globalAlpha = 1;
  if (particles.length > 0) loop();
}

/** Drops every particle and the canvas (static mode). */
export function clearParticles(): void {
  particles = [];
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  canvas?.remove();
  canvas = undefined;
}
