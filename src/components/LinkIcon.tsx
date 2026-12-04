import {
  BookOpen,
  Download,
  FileText,
  Globe,
  Link,
  Mail,
  MessageCircle,
  Play,
  Users,
} from 'lucide';
import {
  siDiscord,
  siGithub,
  siProducthunt,
  siPypi,
  siTelegram,
  siX,
  siYoutube,
} from 'simple-icons';

import type { LinkIconName } from '../lib/linkIcon';

import styles from './LinkIcon.module.css';

/** Lucide's icon data: the SVG children of a 24×24 stroked drawing. */
type IconNode = [tag: string, attrs: Record<string, string | number | undefined>][];

/** Official brand logos, the paths exactly as Simple Icons (CC0) ships them. */
const BRANDS: Partial<Record<LinkIconName, string>> = {
  github: siGithub.path,
  discord: siDiscord.path,
  telegram: siTelegram.path,
  youtube: siYoutube.path,
  x: siX.path,
  pypi: siPypi.path,
  producthunt: siProducthunt.path,
};

/** Plain pictograms, as Lucide (ISC) ships them. */
const GLYPHS: Partial<Record<LinkIconName, IconNode>> = {
  mail: Mail as IconNode,
  globe: Globe as IconNode,
  book: BookOpen as IconNode,
  download: Download as IconNode,
  file: FileText as IconNode,
  play: Play as IconNode,
  chat: MessageCircle as IconNode,
  users: Users as IconNode,
  link: Link as IconNode,
};

const ALLOWED = new Set(['path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'ellipse']);

/** Lucide's attribute names are SVG's (stroke-width…); React wants camelCase. */
function reactAttrs(attrs: IconNode[number][1]): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || key === 'key') continue;
    out[key.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())] = value;
  }
  return out;
}

interface LinkIconProps {
  name: LinkIconName;
  className?: string | undefined;
  /** Sits in running text (not in a flex row with a gap): adds room after it. */
  inline?: boolean;
}

/**
 * The icon in front of a link's label: decorative (the label is always
 * there as text or as the link's name), in the text colour of either theme.
 */
export function LinkIcon({ name, className, inline = false }: LinkIconProps) {
  const cls = [styles.icon, inline ? styles.inline : '', className ?? ''].filter(Boolean).join(' ');
  const brand = BRANDS[name];
  if (brand) {
    return (
      <svg
        className={cls}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        focusable="false"
        data-link-icon={name}
      >
        <path d={brand} />
      </svg>
    );
  }
  const glyph = GLYPHS[name] ?? GLYPHS.link!;
  return (
    <svg
      className={cls}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      data-link-icon={name}
    >
      {glyph.map(([tag, attrs], i) => {
        if (!ALLOWED.has(tag)) return null;
        const Tag = tag as 'path';
        return <Tag key={i} {...reactAttrs(attrs)} />;
      })}
    </svg>
  );
}
