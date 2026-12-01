import { decorList } from '../../lib/decor';

import styles from './InkDecor.module.css';

interface InkDecorProps {
  index: number;
  side: 'start' | 'end';
}

/**
 * One ink drawing on the page margin next to a chapter (wide screens only).
 * Small, so it has a real src from the start and loads natively lazy.
 */
export function InkDecor({ index, side }: InkDecorProps) {
  const inks = decorList('ink');
  const ink = inks.length > 0 ? inks[index % inks.length] : undefined;
  if (!ink) return null;
  return (
    <img
      data-reveal="card"
      className={styles.ink}
      data-side={side}
      data-decor={ink.name}
      src={ink.webp}
      width={ink.width}
      height={ink.height}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
    />
  );
}
