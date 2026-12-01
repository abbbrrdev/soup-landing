/**
 * The hero pictures and where things are on them: every position is a
 * percentage of the picture, measured on the source art, so overlays stay
 * glued to it at any width.
 */

export type Theme = 'day' | 'night';
export type Crop = 'wide' | 'tall';

/** Below 1024px the portrait crop (9:16) is shown, the landscape one (16:9) above. */
export const TALL_MEDIA = '(max-width: 1023px)';
export const WIDE_MEDIA = '(min-width: 1024px)';

interface Cloud {
  file: string;
  /** left / top / width in % of the picture */
  x: number;
  y: number;
  w: number;
}

interface Point {
  x: number;
  y: number;
}

interface Box extends Point {
  w: number;
  h: number;
}

export interface FrameSpec {
  width: number;
  height: number;
  clouds: Cloud[];
  chimney: Point;
  window?: Box;
  lamp?: Point;
  leds?: Point[];
}

export const FRAMES: Record<Theme, Record<Crop, FrameSpec>> = {
  day: {
    wide: {
      width: 1672,
      height: 941,
      clouds: [
        { file: 'day-16x9-cloud0', x: 83.7, y: 32.6, w: 13.9 },
        { file: 'day-16x9-cloud1', x: 65.6, y: 28.6, w: 27.3 },
        { file: 'day-16x9-cloud2', x: 1.4, y: 32.8, w: 15.7 },
      ],
      chimney: { x: 91.8, y: 53.5 },
    },
    tall: {
      width: 941,
      height: 1672,
      clouds: [
        { file: 'day-9x16-cloud0', x: 70.8, y: 12.1, w: 24.8 },
        { file: 'day-9x16-cloud1', x: 4.3, y: 34.6, w: 26.1 },
        { file: 'day-9x16-cloud2', x: 52, y: 53.5, w: 43.5 },
      ],
      chimney: { x: 89.0, y: 72.8 },
    },
  },
  night: {
    wide: {
      width: 1672,
      height: 941,
      clouds: [
        { file: 'night-16x9-cloud1', x: 84.6, y: 33.2, w: 12.7 },
        { file: 'night-16x9-cloud2', x: 66.1, y: 29.8, w: 23.4 },
        { file: 'night-16x9-cloud3', x: 1.7, y: 34.6, w: 14.2 },
      ],
      chimney: { x: 91.8, y: 53.5 },
      window: { x: 76.9, y: 64.3, w: 11.3, h: 10 },
      leds: [
        { x: 85.2, y: 69.2 },
        { x: 86.9, y: 71.0 },
        { x: 85.6, y: 72.8 },
      ],
    },
    tall: {
      width: 941,
      height: 1672,
      clouds: [
        { file: 'night-9x16-cloud0', x: 69.8, y: 7.4, w: 7.8 },
        { file: 'night-9x16-cloud1', x: 7.5, y: 23.2, w: 11.2 },
      ],
      chimney: { x: 88.8, y: 72.7 },
      window: { x: 67.9, y: 77.8, w: 16, h: 5.2 },
      lamp: { x: 87.4, y: 79.4 },
      leds: [
        { x: 79.2, y: 80.5 },
        { x: 80.9, y: 81.4 },
        { x: 79.6, y: 82.2 },
      ],
    },
  },
};

/** Deterministic pseudo-random in [0, 1) so the sky is the same on every load. */
function rand(i: number): number {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export const STARS = Array.from({ length: 10 }, (_, i) => ({
  x: 4 + rand(i) * 92,
  y: 4 + rand(i + 50) * 40,
  delay: -rand(i + 100) * 4,
  big: rand(i + 150) > 0.6,
}));

export const FIREFLIES = Array.from({ length: 7 }, (_, i) => ({
  x: 5 + rand(i + 200) * 85,
  y: 86 + rand(i + 250) * 10,
  delay: -rand(i + 300) * 9,
  duration: 7 + rand(i + 350) * 5,
}));
