import { afterEach, describe, expect, it, vi } from 'vitest';

import { formatDate, isLongText } from './text';

describe('formatDate', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('formats an ISO date in English', () => {
    expect(formatDate('2026-11-25')).toBe('25 November 2026');
  });

  it('stays English when the browser locale is not', () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('ru-RU');
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['ru-RU', 'ru']);
    expect(formatDate('2026-01-02')).toBe('2 January 2026');
  });

  it('does not shift the day across time zones', () => {
    expect(formatDate('2026-12-31')).toBe('31 December 2026');
  });

  it('shows anything that is not YYYY-MM-DD as is, and nothing for empty', () => {
    expect(formatDate('next spring')).toBe('next spring');
    expect(formatDate('2026-13-45')).toBe('2026-13-45');
    expect(formatDate('')).toBeUndefined();
    expect(formatDate(undefined)).toBeUndefined();
  });
});

describe('isLongText', () => {
  it('folds more than four paragraphs or more than 600 characters', () => {
    expect(isLongText(['a', 'b', 'c', 'd'])).toBe(false);
    expect(isLongText(['a', 'b', 'c', 'd', 'e'])).toBe(true);
    expect(isLongText(['x'.repeat(601)])).toBe(true);
    expect(isLongText(['x'.repeat(600)])).toBe(false);
  });
});
