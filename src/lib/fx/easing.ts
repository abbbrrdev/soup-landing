/** Fast start, gentle landing (cubic). */
export function easeOut(t: number): number {
  return 1 - (1 - t) ** 3;
}

/** Canvas pixels per CSS pixel, capped at 2: sharper is not visible at these sizes. */
export function canvasDpr(): number {
  return Math.min(2, window.devicePixelRatio || 1);
}
