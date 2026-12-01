import { CopyButton } from './CopyButton';
import styles from './InstallCommand.module.css';

interface InstallCommandProps {
  command: string;
}

/** The install command (one or more lines) in a small dark terminal window, wrapped (never cut); Copy copies every line. */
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
        {command.split('\n').map((line, i) => (
          <span key={i} className={styles.line}>
            <span className={styles.prompt} aria-hidden="true">
              ${' '}
            </span>
            <code dir="ltr">{line}</code>
          </span>
        ))}
      </pre>
    </div>
  );
}
