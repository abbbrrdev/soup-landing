import { useEffect, useMemo, useState } from 'react';

import { isLite } from '../lib/fx/liteMode';
import { scrollingFast } from '../lib/fx/scrollSpeed';
import { type ParsedHighlight, parseHighlightValue } from '../lib/parseHighlightValue';
import { useInView } from '../lib/useInView';
import { useReducedMotion } from '../lib/useReducedMotion';

import { SafeText } from './SafeText';

const DURATION = 900;

function format(n: number, parsed: ParsedHighlight): string {
  return `${parsed.prefix}${n.toFixed(parsed.decimals)}${parsed.suffix}`;
}

interface CounterProps {
  value: string;
  className?: string | undefined;
}

/** Counts up to a numeric highlight value once it scrolls into view; shows non-numeric values as-is. */
export function Counter({ value, className }: CounterProps) {
  const parsed = useMemo(() => parseHighlightValue(value), [value]);
  const [ref, inView] = useInView<HTMLSpanElement>({ threshold: 0.4 });
  const reducedMotion = useReducedMotion();
  const [display, setDisplay] = useState(() => (parsed ? format(0, parsed) : value));

  useEffect(() => {
    if (!parsed) return;
    // Coming in during a fast scroll, or on a weak device: the number as it is.
    if (!inView || reducedMotion || isLite() || scrollingFast()) {
      setDisplay(format(parsed.number, parsed));
      return;
    }
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION);
      const eased = 1 - (1 - t) ** 3;
      setDisplay(format(parsed.number * eased, parsed));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reducedMotion, parsed]);

  if (!parsed) {
    return (
      <span ref={ref} className={className}>
        <SafeText>{value}</SafeText>
      </span>
    );
  }

  return (
    <span ref={ref} className={className} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {display}
    </span>
  );
}
