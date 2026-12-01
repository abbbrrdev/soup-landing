import { CopyButton } from './CopyButton';
import styles from './InstallCommand.module.css';

interface InstallCommandProps {
  command: string;
}

/** The install command in a small dark terminal window, wrapped (never cut) and copyable. */
export function InstallCommand({ command }: InstallCommandProps) {
  return (
    <div className={styles.terminal} data-reveal="card">
      <div className={styles.bar}>
        <span className={styles.lights} aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        <span className={styles.label}>Terminal</span>
        <CopyButton value={command} />
      </div>
      <pre className={styles.code}>
        <span className={styles.prompt} aria-hidden="true">
          ${' '}
        </span>
        <code dir="ltr">{command}</code>
      </pre>
    </div>
  );
}
