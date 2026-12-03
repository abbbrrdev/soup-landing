import { describe, expect, it } from 'vitest';

import { median, weakHardware } from './liteMode';
import { isFast, step } from './scrollSpeed';

const nav = (fields: { deviceMemory?: number; hardwareConcurrency: number }) =>
  fields as unknown as Navigator & { deviceMemory?: number };

describe('weakHardware', () => {
  it('is weak at 4 GB or 4 cores where the engine reports memory', () => {
    expect(weakHardware(nav({ deviceMemory: 4, hardwareConcurrency: 8 }))).toBe(true);
    expect(weakHardware(nav({ deviceMemory: 8, hardwareConcurrency: 4 }))).toBe(true);
    expect(weakHardware(nav({ deviceMemory: 8, hardwareConcurrency: 8 }))).toBe(false);
  });

  it('decides nothing from rounded core counts alone (WebKit, Gecko)', () => {
    expect(weakHardware(nav({ hardwareConcurrency: 4 }))).toBe(false);
  });
});

describe('median', () => {
  it('takes the middle frame, so a few long frames at load do not count', () => {
    expect(median([16, 16, 17, 200, 16])).toBe(16);
    expect(median([30, 20])).toBe(25);
    expect(median([])).toBe(0);
  });
});

describe('scroll speed', () => {
  it('is fast above 1.5 screens a second', () => {
    expect(isFast(1.6 * 0.844, 844)).toBe(true);
    expect(isFast(1.4 * 0.844, 844)).toBe(false);
  });

  it('counts a long gap between scroll frames as a slow frame, a pause as none', () => {
    expect(step({ speed: 0 }, 10, 40).slowFrame).toBe(true);
    expect(step({ speed: 0 }, 10, 16).slowFrame).toBe(false);
    expect(step({ speed: 0 }, 10, 500)).toEqual({ speed: 10 / 500, slowFrame: false });
  });

  it('smooths the speed over frames', () => {
    expect(step({ speed: 2 }, 0, 16).speed).toBe(1);
  });
});
