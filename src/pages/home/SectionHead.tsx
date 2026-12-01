import { ScrambleLabel } from '../../components/ScrambleLabel';

import styles from './SectionHead.module.css';

interface SectionHeadProps {
  /** Mono label above the heading (interface words). */
  eyebrow: string;
  id: string;
  title: string;
  /** Grey second half of the two-tone heading. */
  muted?: string | undefined;
  align?: 'start' | 'center';
  /** Light text, for the night scene. */
  tone?: 'paper' | 'night';
}

/** Mono label + two-tone h2, shared by the home sections. */
export function SectionHead({
  eyebrow,
  id,
  title,
  muted,
  align = 'start',
  tone = 'paper',
}: SectionHeadProps) {
  return (
    <header className={styles.head} data-align={align} data-tone={tone}>
      <ScrambleLabel className={styles.eyebrow} text={eyebrow} />
      <h2 id={id} className={styles.title}>
        <span>{title}</span>
        {muted ? (
          <>
            {' '}
            <span className={styles.muted}>{muted}</span>
          </>
        ) : null}
      </h2>
    </header>
  );
}
