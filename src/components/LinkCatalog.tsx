import { type CatalogColumn, type CatalogEntry, linkCaption } from '../lib/home/linkCatalog';
import { linkIcon } from '../lib/linkIcon';
import { kindLabel } from '../lib/linkKinds';
import { safeUrl } from '../lib/safeUrl';

import { LinkIcon } from './LinkIcon';
import { SafeText } from './SafeText';

import styles from './LinkCatalog.module.css';

interface LinkCatalogProps {
  columns: CatalogColumn[];
  /** "night": light text on the dark glass panel; "paper": page colours. */
  tone: 'night' | 'paper';
}

/**
 * Links in columns by what they are for (Get started, Read, Code…). Every
 * address goes through safeUrl: anything that is not http(s)/mailto is shown
 * as struck-through text, never as a link.
 */
export function LinkCatalog({ columns, tone }: LinkCatalogProps) {
  if (columns.length === 0) return null;
  return (
    <div className={styles.catalog} data-tone={tone}>
      {columns.map((column) => (
        <div key={column.key} className={styles.column}>
          <h3 className={styles.title}>{column.title}</h3>
          <ul className={styles.list}>
            {column.entries.map((entry, i) => (
              <li key={i} className={styles.item}>
                <CatalogLink entry={entry} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** True for links that stay on this site (anchors, same origin); they get "→" instead of "↗". */
function isInternal(href: string): boolean {
  if (href.startsWith('#') || href.startsWith('mailto:')) return true;
  try {
    return new URL(href, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

/**
 * One full-width row: the label, a small mono caption below (the project, or
 * the domain), an arrow on the far side: "↗" leaves the site, "→" does not.
 */
export function CatalogLink({ entry }: { entry: CatalogEntry }) {
  const { link } = entry;
  const href = safeUrl(link.url);
  const caption = linkCaption(entry);
  const text = (
    <span className={styles.text}>
      <SafeText className={styles.label}>{link.label ?? kindLabel(link.kind)}</SafeText>
      {caption ? (
        <>
          <span className="visuallyHidden">, </span>
          <SafeText className={styles.caption}>{caption}</SafeText>
        </>
      ) : null}
    </span>
  );
  if (!href) {
    return (
      <span
        className={`${styles.row} ${styles.unsafe}`}
        title="This link was not shown because of its address"
      >
        {text}
      </span>
    );
  }
  const internal = isInternal(href);
  const opensTab = !href.startsWith('mailto:') && !internal;
  const icon = href.startsWith('#') ? undefined : linkIcon(link.url, link.kind);
  return (
    <a
      className={styles.row}
      href={href}
      {...(opensTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {icon ? <LinkIcon name={icon} className={styles.icon} /> : null}
      {text}
      <span className={styles.arrow} aria-hidden="true">
        {internal ? '→' : '↗'}
      </span>
    </a>
  );
}
