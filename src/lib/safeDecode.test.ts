import { describe, expect, it } from 'vitest';

import { safeDecode } from './safeDecode';

describe('safeDecode', () => {
  it('decodes valid escapes', () => {
    expect(safeDecode('soup%20cli')).toBe('soup cli');
    expect(safeDecode('p-soup-cli')).toBe('p-soup-cli');
    expect(safeDecode('%D0%B0')).toBe('а');
  });

  it('returns null for malformed escapes instead of throwing', () => {
    expect(safeDecode('%E0%A4%A')).toBeNull();
    expect(safeDecode('p-%FF')).toBeNull();
    expect(safeDecode('%')).toBeNull();
  });
});
