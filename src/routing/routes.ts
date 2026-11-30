/**
 * `home` may carry an in-page anchor: a hash that does not start with '/'
 * (e.g. `#about`, `#p-soup-cli`) is a section of the home page, not a route.
 */
export type Route =
  { name: 'home'; anchor?: string } | { name: 'project'; id: string } | { name: 'not-found' };

const PROJECT_PATH = /^\/projects\/(.+)$/;
const ANCHOR = /^[A-Za-z][\w-]*$/;

/** Parses the hash part of the URL (with or without the leading '#') into a Route. */
export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, '');
  if (path === '' || path === '/') return { name: 'home' };

  if (!path.startsWith('/')) {
    return ANCHOR.test(path) ? { name: 'home', anchor: path } : { name: 'not-found' };
  }

  const match = PROJECT_PATH.exec(path);
  if (!match) return { name: 'not-found' };

  const encoded = match[1];
  if (!encoded) return { name: 'not-found' };

  try {
    const id = decodeURIComponent(encoded);
    return id ? { name: 'project', id } : { name: 'not-found' };
  } catch {
    return { name: 'not-found' };
  }
}

export function projectHref(id: string): string {
  return `#/projects/${encodeURIComponent(id)}`;
}

/** DOM id of a project's card on the home page; ids are already [a-z0-9-] after normalization. */
export function projectAnchorId(id: string): string {
  return `p-${id}`;
}

export const homeHref = '#/';
