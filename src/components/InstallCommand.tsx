import { CommandLine } from './CommandLine';
import { CopyButton } from './CopyButton';

import styles from './InstallCommand.module.css';

interface InstallCommandProps {
  command: string;
}

/**
 * The install command in a small dark terminal window, one line per command
 * (a long one scrolls sideways inside the window, never breaks in a word).
 * Several commands (one per line): each line has its own small Copy, and the
 * bar has "Copy all".
 */
export function InstallCommand({ command }: InstallCommandProps) {
  const lines = command.split('\n');
  const several = lines.length > 1;
  return (
    <div className={styles.terminal} data-reveal="card">
      <div className={styles.bar}>
        <span className={styles.lights} aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        <span className={styles.label}>Terminal</span>
        <CopyButton value={command} label={several ? 'Copy all' : 'Copy'} />
      </div>
      <pre className={styles.code}>
        {lines.map((line, i) => (
          <span key={i} className={styles.line} data-several={several || undefined}>
            <span className={styles.sigil} aria-hidden="true">
              ${' '}
            </span>
            <CommandLine command={line} className={styles.command} />
            {several ? (
              <span className={styles.lineCopy}>
                <CopyButton value={line} size="small" ariaLabel={`Copy line ${i + 1}`} />
              </span>
            ) : null}
          </span>
        ))}
      </pre>
    </div>
  );
}
