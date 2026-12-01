/**
 * Resolves `image` to a src we are willing to request.
 *
 * The site works offline and makes no request to another host, but `image`
 * may be a full URL to one. Only images that resolve to the page's own origin
 * (paths relative to site.json, which ships inside dist) are ever loaded; a
 * cross-origin URL is treated as "no image": the project renders without one,
 * same as a missing file (see README, How data is handled).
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
