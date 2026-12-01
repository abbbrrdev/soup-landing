/**
 * Pixel dissolve between two scenes, drawn on a canvas: every cell has its
 * own stable random value and takes the fill colour when that value is below
 * a density that eases (smoothstep) from solid at the bottom to nothing
 * higher up. No dither pattern, no rows of steps: scattered pixels, denser
 * towards the fill. Pure drawing code; PixelEdge wires it to scroll.
 */

/**
 * Stable hash of a cell in [0, 1): a full-avalanche integer mix
 * ("lowbias32"), so neighbouring cells are unrelated — no runs, no stripes,
 * no repeat along a row at any width.
 */
export function hash(x: number, y: number, salt = 0): number {
  let h = (Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77) ^ Math.imul(salt, 0xc2b2ae3d)) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export interface DissolveBand {
  /** Solid rows at the bottom, in CSS px. */
  base: number;
  /** Height of the scattered band above the base, in CSS px. */
  band: number;
}

export interface DissolveOptions extends DissolveBand {
  /** Canvas size in CSS px. */
  width: number;
  height: number;
  dpr: number;
  /** Cell size in CSS px. */
  cell: number;
  color: string;
  /** A few cells in the thin part of the band take one of these colours instead. */
  dust?: readonly string[] | undefined;
  dustShare?: number;
}

export function drawDissolve(ctx: CanvasRenderingContext2D, o: DissolveOptions): void {
  const { width, height, dpr, cell, color, base, band, dust, dustShare = 0.07 } = o;
  const canvas = ctx.canvas;
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const px = cell * dpr;
  const cols = Math.ceil(width / cell);
  const rows = Math.ceil(Math.min(height, base + band) / cell);
  const bottom = canvas.height;

  let current = '';
  for (let r = 0; r < rows; r += 1) {
    const density = 1 - smoothstep(base, base + band, (r + 0.5) * cell);
    if (density <= 0) break;
    const y = Math.round(bottom - (r + 1) * px);
    for (let c = 0; c < cols; c += 1) {
      if (hash(c, r) >= density) continue;
      let paint = color;
      if (dust && dust.length > 0 && density < 0.85) {
        const d = hash(c, r, 7);
        if (d < dustShare) paint = dust[Math.floor((d / dustShare) * dust.length)] ?? color;
      }
      if (paint !== current) {
        ctx.fillStyle = paint;
        current = paint;
      }
      ctx.fillRect(Math.round(c * px), y, Math.ceil(px), Math.ceil(px));
    }
  }
}
