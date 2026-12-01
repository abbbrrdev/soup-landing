import { useId, useState } from 'react';

import { useStaticMode } from '../lib/fx/staticMode';
import { isLongText } from '../lib/text';

import { SafeText } from './SafeText';

import styles from './LongText.module.css';

interface LongTextProps {
  paragraphs: string[];
  className?: string | undefined;
}

/**
 * Paragraphs from the data. A long text starts folded to four lines under a
 * fade, with "Show all" (aria-expanded) — never cut for good. Unfolded in
 * static mode.
 */
export function LongText({ paragraphs, className }: LongTextProps) {
  const id = useId();
  const staticMode = useStaticMode();
  const [open, setOpen] = useState(false);
  const foldable = isLongText(paragraphs) && !staticMode;
  const folded = foldable && !open;

  return (
    <div className={styles.wrap}>
      <div id={id} className={className} data-folded={folded || undefined}>
        {paragraphs.map((paragraph, i) => (
          <SafeText as="p" key={i}>
            {paragraph}
          </SafeText>
        ))}
      </div>
      {foldable ? (
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? 'Show less' : 'Show all'}
        </button>
      ) : null}
    </div>
  );
}
