import { describe, expect, it } from 'vitest';

import { scrambleFrame } from './scramble';

describe('scrambleFrame', () => {
  it('settles from the left, keeps spaces and ends with the text', () => {
    const zero = () => 0;
    expect(scrambleFrame('AB CD', 1)).toBe('AB CD');
    expect(scrambleFrame('AB CD', 0, zero)).toBe('AA AA');
    expect(scrambleFrame('AB CD', 0.4, zero)).toBe('AB AA');
  });
});
