/**
 * Resolves `image` to a src we are willing to request.
 *
 * Policy decision (documented in README): the gate forbids any request
 * outside 127.0.0.1 while the page loads, but `image` may be a full URL to
 * another host. Rather than risk a silent cross-origin request — or trying
 * to detect "judge mode" — we only ever load images that resolve to the
 * same origin as the page itself (i.e. paths relative to site.json, which
 * ships inside dist). A cross-origin image URL is treated as "no image":
 * the project simply renders without one, same as a missing file.
 */
export function resolveImageSrc(path: string | undefined): string | undefined {
  if (!path) return undefined;
  let url: URL;
  try {
    url = new URL(path, window.location.href);
  } catch {
    return undefined;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
  if (url.origin !== window.location.origin) return undefined;
  return url.toString();
}
