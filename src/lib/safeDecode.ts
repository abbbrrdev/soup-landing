/**
 * decodeURIComponent that never throws: a malformed escape in a hand-typed or
 * shared link (`#%E0%A4%A`) yields null instead of an uncaught URIError.
 */
export function safeDecode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}
