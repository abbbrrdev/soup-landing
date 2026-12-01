import { ScrambleLabel } from '../../components/ScrambleLabel';
import type { Company } from '../../data/types';
import { statementParts } from '../../lib/home/statement';
import { useInView } from '../../lib/useInView';

import styles from './Statement.module.css';

interface StatementProps {
  company: Company;
}

/**
 * What the company makes, in one large two-tone sentence built from the data
 * (name + tagline, or + the first sentence of about). The last words of the
 * dark part get a red hand-drawn underline, drawn when it comes into view.
 */
export function Statement({ company }: StatementProps) {
  const { lead, marked, rest } = statementParts(company);
  const [ref, inView] = useInView<HTMLHeadingElement>({ rootMargin: '0px 0px -20% 0px' });

  return (
    <section className={styles.statement} aria-labelledby="statement-title">
      <ScrambleLabel className={styles.eyebrow} text="What we make" />
      <h2 ref={ref} id="statement-title" className={styles.text} data-drawn={inView || undefined}>
        <span className={styles.dark} dir="auto">
          {lead ? `${lead} ` : null}
          <span className={styles.marked}>
            {marked}
            <svg
              className={styles.underline}
              viewBox="0 0 200 14"
              preserveAspectRatio="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M3 9.5C38 5 71 4.2 104 5.6c31 1.3 62 3.4 93 1.4M14 12.2c40-2.6 92-3.1 150-1.6"
                pathLength={1}
              />
            </svg>
          </span>
        </span>
        {rest ? (
          <>
            {' '}
            <span className={styles.rest} dir="auto">
              {rest}
            </span>
          </>
        ) : null}
      </h2>
    </section>
  );
}
