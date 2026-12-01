import { describe, expect, it } from 'vitest';

import { layoutName, splitName } from './dotNameLayout';

/** A fake font: every character is 0.6em wide. */
const measure = (text: string, size: number) => [...text].length * size * 0.6;

describe('splitName', () => {
  it('keeps short names on one line and splits long ones near the middle', () => {
    expect(splitName('Soup')).toEqual(['Soup']);
    expect(splitName('Synthetic Fortytest Holding Group')).toEqual([
      'Synthetic Fortytest',
      'Holding Group',
    ]);
    expect(splitName('Averyveryverylongnamewithoutspaces')).toEqual([
      'Averyveryverylongnamewithoutspaces',
    ]);
  });
});

describe('layoutName', () => {
  it('caps a short name at the largest size', () => {
    expect(layoutName('Soup', 1200, measure, 280).fontSize).toBe(280);
  });

  it('shrinks a long name until its widest line fits', () => {
    const layout = layoutName('A'.repeat(40), 328, measure, 280);
    expect(layout.lines).toHaveLength(1);
    expect(measure(layout.lines[0] ?? '', layout.fontSize)).toBeLessThanOrEqual(328);
    expect(layout.fontSize).toBeGreaterThanOrEqual(10);
  });

  it('gives two lines their height', () => {
    const layout = layoutName('Synthetic Fortytest Holding Group', 328, measure, 280);
    expect(layout.lines).toHaveLength(2);
    expect(layout.height).toBe(layout.lineHeight * 2);
  });
});
