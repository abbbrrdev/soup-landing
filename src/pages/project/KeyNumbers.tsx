import { Counter } from '../../components/Counter';
import { SafeText } from '../../components/SafeText';
import type { Highlight } from '../../data/types';
import type { CSSVars } from '../../lib/cssVars';

import styles from './ProjectPage.module.css';

/** Up to this many characters a highlight value is a "number" and stays on one line. */
const NUMBER_MAX_CHARS = 12;

/**
 * One size for every key number, picked so the longest value still fits its
 * cell on one line (see .highlightValue): numbers side by side never differ in
 * size. Longer values are treated as text and may wrap.
 */
function sizing(values: string[]): { long: boolean; chars: number } {
  const chars = Math.max(1, ...values.map((v) => [...v].length));
  return { long: chars > NUMBER_MAX_CHARS, chars };
}

export function KeyNumbers({ highlights }: { highlights: Highlight[] }) {
  const { long, chars } = sizing(highlights.map((h) => h.value));
  const style: CSSVars = { '--chars': chars };

  return (
    <section className={styles.section} aria-labelledby="highlights-title" data-index="Key numbers">
      <h2 id="highlights-title" className={styles.sectionTitle}>
        Key numbers
      </h2>
      <dl
        data-reveal="card"
        className={styles.highlights}
        data-long={long || undefined}
        style={style}
      >
        {highlights.map((h, i) => (
          <div className={`${styles.highlight} ragged`} key={i}>
            <dt className={styles.highlightValue}>
              <Counter value={h.value} />
            </dt>
            {h.label ? (
              <dd className={styles.highlightLabel}>
                <SafeText>{h.label}</SafeText>
              </dd>
            ) : null}
          </div>
        ))}
      </dl>
    </section>
  );
}
