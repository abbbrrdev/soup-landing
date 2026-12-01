const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Formats a YYYY-MM-DD date for display; anything else is shown verbatim. */
export function formatDate(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (!DATE_PATTERN.test(value)) return value;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/** Longer than this many characters, or more paragraphs than this, and a text starts folded. */
const FOLD_CHARS = 600;
const FOLD_PARAGRAPHS = 4;

export function isLongText(paragraphs: readonly string[]): boolean {
  return (
    paragraphs.length > FOLD_PARAGRAPHS || paragraphs.reduce((n, p) => n + p.length, 0) > FOLD_CHARS
  );
}
