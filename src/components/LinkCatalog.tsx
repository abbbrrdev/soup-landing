import type { CatalogColumn, CatalogEntry } from '../lib/homeModel';
import { kindLabel } from '../lib/linkKinds';
import { safeUrl } from '../lib/safeUrl';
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

function CatalogLink({ entry }: { entry: CatalogEntry }) {
  const { link, projectName } = entry;
  const href = safeUrl(link.url);
  const text = (
    <>
      <SafeText className={styles.label}>{link.label ?? kindLabel(link.kind)}</SafeText>
      {projectName ? (
        <>
          <span aria-hidden="true"> · </span>
          <span className="visuallyHidden">, </span>
          <SafeText className={styles.project}>{projectName}</SafeText>
        </>
      ) : null}
    </>
  );
  if (!href) {
    return (
      <span className={styles.unsafe} title="This link was not shown because of its address">
        {text}
      </span>
    );
  }
  const external = !href.startsWith('mailto:');
  return (
    <a
      className={styles.link}
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {text}
      {external ? (
        <span className={styles.arrow} aria-hidden="true">
          ↗
        </span>
      ) : null}
    </a>
  );
}
