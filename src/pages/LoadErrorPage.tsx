import styles from './StatusPage.module.css';

interface LoadErrorPageProps {
  reason: string;
}

export function LoadErrorPage({ reason }: LoadErrorPageProps) {
  return (
    <main className={styles.main} data-load-error={reason}>
      <p className="monoLabel">Unavailable</p>
      <h1 id="page-title" tabIndex={-1} className={styles.title}>
        This page could not load its content
      </h1>
      <p className={styles.text}>Try reloading the page in a moment.</p>
    </main>
  );
}
