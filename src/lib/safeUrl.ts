const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

/**
 * Only http(s) and mailto survive as clickable links. Everything else
 * (javascript:, data:, vbscript:) is rejected so the caller can render the
 * raw text instead of an <a href>.
 *
 * `new URL()` follows the WHATWG URL Standard, which already strips leading/
 * trailing C0 control chars and ASCII tab/newline from anywhere in the input
 * and always serializes the scheme in lowercase — so case tricks like
 * " JaVaScRiPt:" or "java\tscript:" resolve to protocol "javascript:" here
 * and get rejected, with no extra cleanup needed.
 */
export function safeUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return undefined;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return undefined;
  }
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) return undefined;
  return parsed.toString();
}
