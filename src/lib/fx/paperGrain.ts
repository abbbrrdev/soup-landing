/**
 * The page's paper grain (the root's background image, see styles/global.css)
 * as an image a canvas can paint with. Read from the computed style, so the
 * grain lives in one place; loaded once and shared.
 */

/** Tile size of the grain in CSS px (the SVG's own width and height). */
export const GRAIN_TILE = 160;

let pending: Promise<HTMLCanvasElement | null> | undefined;
let ready: HTMLCanvasElement | null = null;

/** The grain if it has already loaded, else null. */
export function paperGrainNow(): HTMLCanvasElement | null {
  return ready;
}

/**
 * Loads the grain once and rasterises it into a 160×160 bitmap: drawing the
 * SVG itself would run its turbulence filter on every paint of every edge.
 * Resolves null when there is none or it fails.
 */
export function loadPaperGrain(): Promise<HTMLCanvasElement | null> {
  pending ??= new Promise((resolve) => {
    const value = getComputedStyle(document.documentElement).backgroundImage;
    const match = /^url\((['"]?)(.+)\1\)$/s.exec(value.trim());
    const src = match?.[2];
    if (!src) {
      resolve(null);
      return;
    }
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      const bitmap = document.createElement('canvas');
      bitmap.width = GRAIN_TILE;
      bitmap.height = GRAIN_TILE;
      const ctx = bitmap.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(image, 0, 0, GRAIN_TILE, GRAIN_TILE);
      ready = bitmap;
      resolve(bitmap);
    };
    image.onerror = () => resolve(null);
    image.src = src;
  });
  return pending;
}
