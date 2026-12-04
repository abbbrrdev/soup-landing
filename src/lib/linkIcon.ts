import { safeUrl } from './safeUrl';

/** Brand logos (Simple Icons) and plain pictograms (Lucide) a link can carry. */
export type LinkIconName =
  | 'github'
  | 'discord'
  | 'telegram'
  | 'youtube'
  | 'x'
  | 'pypi'
  | 'producthunt'
  | 'mail'
  | 'globe'
  | 'book'
  | 'download'
  | 'file'
  | 'play'
  | 'chat'
  | 'users'
  | 'link';

/**
 * By host (and its subdomains): the brand wins over the kind. Only brands
 * whose official logo is in Simple Icons: LinkedIn asked for its logo to be
 * removed from there, so linkedin.com links get their kind's icon.
 */
const BY_HOST: [host: string, icon: LinkIconName][] = [
  ['github.com', 'github'],
  ['discord.gg', 'discord'],
  ['discord.com', 'discord'],
  ['t.me', 'telegram'],
  ['telegram.me', 'telegram'],
  ['youtube.com', 'youtube'],
  ['youtu.be', 'youtube'],
  ['x.com', 'x'],
  ['twitter.com', 'x'],
  ['pypi.org', 'pypi'],
  ['producthunt.com', 'producthunt'],
];

const BY_KIND: Record<string, LinkIconName> = {
  site: 'globe',
  docs: 'book',
  github: 'github',
  download: 'download',
  paper: 'file',
  video: 'play',
  community: 'chat',
  social: 'users',
};

/**
 * The icon of a link, strictly from its data: the address's domain (after
 * safeUrl) first, then its kind, else a plain link icon. An address that
 * safeUrl rejects gets none (it is shown as text, not as a link).
 */
export function linkIcon(url: string | undefined, kind: string): LinkIconName | undefined {
  const href = safeUrl(url);
  if (!href) return undefined;
  if (href.startsWith('mailto:')) return 'mail';
  let host = '';
  try {
    host = new URL(href).hostname.toLowerCase().replace(/\.$/, '');
  } catch {
    return undefined;
  }
  for (const [domain, icon] of BY_HOST) {
    if (host === domain || host.endsWith(`.${domain}`)) return icon;
  }
  return BY_KIND[kind] ?? 'link';
}
