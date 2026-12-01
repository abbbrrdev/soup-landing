import { useId, useState } from 'react';

import type { Feature } from '../data/types';

import { SafeText } from './SafeText';

import styles from './FeatureAccordion.module.css';

interface FeatureAccordionProps {
  features: Feature[];
  /** Number of the chapter: items are numbered "2.1", "2.2"…; without it "01", "02"… */
  chapter?: number | undefined;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Features as a numbered accordion. A feature with a text opens with a
 * button (aria-expanded); one without a text is a plain row. The first one
 * starts open, so the list never looks empty.
 */
export function FeatureAccordion({ features, chapter }: FeatureAccordionProps) {
  const baseId = useId();
  const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set([0]));
  if (features.length === 0) return null;

  const toggle = (i: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <ol className={styles.list} data-reveal="group">
      {features.map((feature, i) => {
        const number = chapter ? `${chapter}.${i + 1}` : pad(i + 1);
        const panelId = `${baseId}-${i}`;
        const expanded = open.has(i);
        const head = (
          <>
            <span className={styles.number} aria-hidden="true">
              {number}
            </span>
            <SafeText className={styles.title}>{feature.title}</SafeText>
          </>
        );
        return (
          <li key={i} className={styles.item}>
            {feature.text ? (
              <>
                <button
                  type="button"
                  className={styles.head}
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() => toggle(i)}
                >
                  {head}
                  <span className={styles.sign} aria-hidden="true" />
                </button>
                <div id={panelId} className={styles.panel} hidden={!expanded}>
                  <SafeText as="p">{feature.text}</SafeText>
                </div>
              </>
            ) : (
              <div className={styles.head}>{head}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
