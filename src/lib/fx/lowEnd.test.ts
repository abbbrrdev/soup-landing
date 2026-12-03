import { describe, expect, it } from 'vitest';

import { judgeWindow, median, weakHardware } from './liteMode';
import { isFast, windowSpeed } from './scrollSpeed';

const nav = (fields: { deviceMemory?: number; hardwareConcurrency: number }) =>
  fields as unknown as Navigator & { deviceMemory?: number };

describe('weakHardware', () => {
  it('trusts only a very small memory, never the core count (Brave randomises it)', () => {
    expect(weakHardware(nav({ deviceMemory: 2, hardwareConcurrency: 8 }))).toBe(true);
    expect(weakHardware(nav({ deviceMemory: 8, hardwareConcurrency: 2 }))).toBe(false);
    expect(weakHardware(nav({ deviceMemory: 4, hardwareConcurrency: 4 }))).toBe(false);
  });

  it('decides nothing where memory is not reported (WebKit, Gecko)', () => {
    expect(weakHardware(nav({ hardwareConcurrency: 2 }))).toBe(false);
  });
});

describe('median', () => {
  it('takes the middle frame, so a few long frames at load do not count', () => {
    expect(median([16, 16, 17, 200, 16])).toBe(16);
    expect(median([30, 20])).toBe(25);
    expect(median([])).toBe(0);
  });
});

describe('frame-rate windows', () => {
  const frames = (ms: number) => Array<number>(40).fill(ms);

  it('one good window settles it as full', () => {
    expect(judgeWindow(frames(17), 1)).toEqual({ verdict: 'full', badStreak: 0 });
  });

  it('lite only after two slow windows in a row', () => {
    const first = judgeWindow(frames(40), 0);
    expect(first).toEqual({ verdict: undefined, badStreak: 1 });
    expect(judgeWindow(frames(40), first.badStreak).verdict).toBe('lite');
  });

  it('a window with too few frames says nothing', () => {
    expect(judgeWindow([40, 40], 1)).toEqual({ verdict: undefined, badStreak: 1 });
  });
});

describe('scroll speed', () => {
  it('is fast above 4.5 screens a second', () => {
    expect(isFast(4.6 * 0.9, 900)).toBe(true);
    expect(isFast(4.4 * 0.9, 900)).toBe(false);
  });

  it('is the distance over the last 250ms, not one event', () => {
    // A trackpad burst: 110px every 16ms for 5 events, after a rest at y=0.
    const burst = [
      { t: 0, y: 0 },
      ...[1, 2, 3, 4, 5].map((i) => ({ t: 1000 + i * 16, y: i * 110 })),
    ];
    expect(windowSpeed(burst, 1080)).toBeCloseTo(550 / 250);
    // Long after it, the anchor is the last position: no speed.
    expect(windowSpeed(burst, 1400)).toBe(0);
  });
});
