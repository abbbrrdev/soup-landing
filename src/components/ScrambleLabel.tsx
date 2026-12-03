import { useEffect, useRef, useState } from 'react';

import { isLite } from '../lib/fx/liteMode';
import { scrambleFrame } from '../lib/fx/scramble';
import { scrollingFast } from '../lib/fx/scrollSpeed';
import { isStaticMode } from '../lib/fx/staticMode';
import { useReducedMotion } from '../lib/useReducedMotion';

interface ScrambleLabelProps {
  /** Interface words only; data text is never scrambled. */
  text: string;
  className?: string | undefined;
}

const DURATION_MS = 520;

/**
 * A mono label that scrambles for a moment the first time it comes into view.
 * Screen readers and copy/paste get the real text; the moving glyphs are
 * aria-hidden. Static under reduced motion.
 */
export function ScrambleLabel({ text, className }: ScrambleLabelProps) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(text);

  useEffect(() => {
    const node = ref.current;
    if (!node || reduced || typeof IntersectionObserver === 'undefined') return;
    let frame = 0;
    const run = () => {
      const start = performance.now();
      const step = (now: number) => {
        const t = (now - start) / DURATION_MS;
        setShown(t >= 1 ? text : scrambleFrame(text, t));
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        if (!isStaticMode() && !isLite() && !scrollingFast()) run();
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    io.observe(node);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      setShown(text);
    };
  }, [text, reduced]);

  return (
    <p ref={ref} className={className}>
      <span className="visuallyHidden">{text}</span>
      <span aria-hidden="true">{shown}</span>
    </p>
  );
}
