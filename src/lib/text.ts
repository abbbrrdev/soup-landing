const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The interface is in English, so dates are too, whatever the browser's
 * locale: "25 November 2026". One formatter for the whole page.
 */
const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
});

/** Formats a YYYY-MM-DD date for display; anything else is shown verbatim. */
export function formatDate(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (!DATE_PATTERN.test(value)) return value;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return DATE_FORMAT.format(date);
}

/** Longer than this many characters, or more paragraphs than this, and a text starts folded. */
const FOLD_CHARS = 600;
const FOLD_PARAGRAPHS = 4;

export function isLongText(paragraphs: readonly string[]): boolean {
  return (
    paragraphs.length > FOLD_PARAGRAPHS || paragraphs.reduce((n, p) => n + p.length, 0) > FOLD_CHARS
  );
}
