import { SafeText } from '../components/SafeText';
import type { Company } from '../data/types';
import { homeHref } from '../routing/routes';

import styles from './StatusPage.module.css';

interface NotFoundPageProps {
  company: Company;
}

export function NotFoundPage({ company }: NotFoundPageProps) {
  return (
    <main id="main" tabIndex={-1} className={styles.main}>
      <p className="monoLabel">404</p>
      <h1 id="page-title" tabIndex={-1} className={styles.title}>
        Page not found
      </h1>
      <p className={styles.text}>
        There is no page at this address on <SafeText>{company.name}</SafeText>.
      </p>
      <a className={styles.action} href={homeHref}>
        Back to all projects
      </a>
    </main>
  );
}
