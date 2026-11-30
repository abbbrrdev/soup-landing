import styles from './StatusPage.module.css';

export function LoadingScreen() {
  return (
    <main className={styles.main} aria-busy="true">
      <p className="monoLabel">Loading</p>
    </main>
  );
}
