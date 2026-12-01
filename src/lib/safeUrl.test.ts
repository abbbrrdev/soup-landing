import { describe, expect, it } from 'vitest';

import { safeUrl } from './safeUrl';

describe('safeUrl', () => {
  it('allows http, https and mailto', () => {
    expect(safeUrl('https://example.com')).toBe('https://example.com/');
    expect(safeUrl('http://example.com/a')).toBe('http://example.com/a');
    expect(safeUrl('mailto:team@trysoup.dev')).toBe('mailto:team@trysoup.dev');
  });

  it('rejects javascript: including case and whitespace tricks', () => {
    expect(safeUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeUrl(' JaVaScRiPt:alert(1)')).toBeUndefined();
    expect(safeUrl('java\tscript:alert(1)')).toBeUndefined();
    expect(safeUrl('java\nscript:alert(1)')).toBeUndefined();
  });

  it('rejects other dangerous or non-web schemes', () => {
    expect(safeUrl('data:text/html,<script>alert(1)</script>')).toBeUndefined();
    expect(safeUrl('vbscript:msgbox(1)')).toBeUndefined();
    expect(safeUrl('file:///etc/passwd')).toBeUndefined();
  });

  it('rejects empty, undefined and garbage input', () => {
    expect(safeUrl(undefined)).toBeUndefined();
    expect(safeUrl('')).toBeUndefined();
    expect(safeUrl('not a url at all')).toBeUndefined();
  });
});
