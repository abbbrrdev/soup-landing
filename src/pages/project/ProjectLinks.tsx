import { LinkCatalog } from '../../components/LinkCatalog';
import { SafeText } from '../../components/SafeText';
import type { CatalogColumn } from '../../lib/home/linkCatalog';

import styles from './ProjectPage.module.css';

interface ProjectLinksProps {
  name: string;
  columns: CatalogColumn[];
}

/** "Everything else": the project's links, in columns by what they are for. */
export function ProjectLinks({ name, columns }: ProjectLinksProps) {
  return (
    <section className={styles.everything} aria-labelledby="links-title" data-index="Links">
      <h2 id="links-title" className={styles.everythingTitle}>
        <span>Everything else.</span>{' '}
        <span className={styles.muted}>
          Links for <SafeText>{name}</SafeText>.
        </span>
      </h2>
      <div data-reveal="card">
        <div className={`${styles.everythingPanel} ragged`}>
          <LinkCatalog columns={columns} tone="paper" />
        </div>
      </div>
    </section>
  );
}
