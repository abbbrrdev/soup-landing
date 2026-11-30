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
