import type { Company } from '../data/types';
import { LinkList } from './LinkList';
import { scrollToTop } from '../lib/scrollToTop';
import styles from './SiteFooter.module.css';

interface SiteFooterProps {
  company: Company;
}

export function SiteFooter({ company }: SiteFooterProps) {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <p className={styles.name} dir="auto">
          {company.name}
        </p>
        <LinkList links={company.links} className={styles.links} />
        <button type="button" className={styles.top} onClick={scrollToTop}>
          Back to top <span aria-hidden="true">↑</span>
        </button>
      </div>
    </footer>
  );
}
