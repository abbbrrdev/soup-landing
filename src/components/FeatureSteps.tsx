import { useEffect, useRef, useState } from 'react';

import type { Feature } from '../data/types';

import { SafeText } from './SafeText';

import styles from './FeatureSteps.module.css';

interface FeatureStepsProps {
  features: Feature[];
}

/**
 * Two to four features as numbered steps: a pixel-framed square with the
 * number, a line down to the next one, the title large and the text below.
 * The step crossing the middle of the screen is lit with the accent.
 */
export function FeatureSteps({ features }: FeatureStepsProps) {
  const listRef = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof IntersectionObserver === 'undefined') return;
    const items = [...list.children];
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(items.indexOf(entry.target));
        }
      },
      // A thin band across the middle of the viewport.
      { rootMargin: '-45% 0px -45% 0px' },
    );
    items.forEach((item) => io.observe(item));
    return () => io.disconnect();
  }, [features.length]);

  return (
    <ol ref={listRef} className={styles.steps} data-reveal="group">
      {features.map((feature, i) => (
        <li key={i} className={styles.step} data-active={i === active || undefined}>
          <span className={styles.number} aria-hidden="true">
            {i + 1}
          </span>
          <div className={styles.body}>
            <SafeText as="h3" className={styles.title}>
              {feature.title}
            </SafeText>
            {feature.text ? (
              <SafeText as="p" className={styles.text}>
                {feature.text}
              </SafeText>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
