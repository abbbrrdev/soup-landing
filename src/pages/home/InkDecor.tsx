import { decorList } from '../../lib/decor';
import { useLoadWhenNear } from '../../lib/useLoadWhenNear';

import styles from './InkDecor.module.css';

interface InkDecorProps {
  index: number;
  side: 'start' | 'end';
}

/**
 * One ink drawing on the page margin next to a chapter (wide screens only).
 * Small, so it has a real src from the start; natively lazy until it is
 * within 1.5 screens (lib/useLoadWhenNear), then eager — the browsers' own
 * lazy distance differs too much (Firefox's is short). Hidden on narrow
 * screens, where it never loads.
 */
export function InkDecor({ index, side }: InkDecorProps) {
  const [ref, near] = useLoadWhenNear<HTMLImageElement>();
  const inks = decorList('ink');
  const ink = inks.length > 0 ? inks[index % inks.length] : undefined;
  if (!ink) return null;
  return (
    <img
      ref={ref}
      data-reveal="card"
      className={styles.ink}
      data-side={side}
      data-decor={ink.name}
      src={ink.webp}
      width={ink.width}
      height={ink.height}
      alt=""
      aria-hidden="true"
      loading={near ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
}
