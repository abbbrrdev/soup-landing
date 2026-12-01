import { describe, expect, it } from 'vitest';

import { parseHighlightValue } from './parseHighlightValue';

describe('parseHighlightValue', () => {
  it('parses a plain integer', () => {
    expect(parseHighlightValue('23')).toEqual({ prefix: '', number: 23, decimals: 0, suffix: '' });
  });

  it('parses a decimal with a unit suffix', () => {
    expect(parseHighlightValue('3.32 GB')).toEqual({
      prefix: '',
      number: 3.32,
      decimals: 2,
      suffix: ' GB',
    });
  });

  it('keeps a leading non-digit prefix like a tilde', () => {
    expect(parseHighlightValue('~119.6 tok/s')).toEqual({
      prefix: '~',
      number: 119.6,
      decimals: 1,
      suffix: ' tok/s',
    });
  });

  it('strips thousands separators', () => {
    expect(parseHighlightValue('1,234 requests')).toEqual({
      prefix: '',
      number: 1234,
      decimals: 0,
      suffix: ' requests',
    });
  });

  it('returns undefined for non-numeric text', () => {
    expect(parseHighlightValue('Linux pilot')).toBeUndefined();
    expect(parseHighlightValue('')).toBeUndefined();
  });
});
