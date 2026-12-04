import { useRef } from 'react';

import { useScrollFade } from '../lib/useScrollFade';

import styles from './CommandLine.module.css';

interface CommandLineProps {
  command: string;
  className?: string | undefined;
}

/**
 * A shell command on one line, never broken inside a word: when it does not
 * fit, it scrolls sideways inside its own box (no scrollbar on desktop, the
 * cut edge fades out). The page itself never scrolls sideways.
 */
export function CommandLine({ command, className }: CommandLineProps) {
  const ref = useRef<HTMLElement>(null);
  useScrollFade(ref, command);
  return (
    <code
      ref={ref}
      className={className ? `${styles.line} ${className}` : styles.line}
      dir="ltr"
      title={command}
    >
      {command}
    </code>
  );
}
