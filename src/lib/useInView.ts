import { useEffect, useRef, useState } from 'react';

interface UseInViewOptions {
  rootMargin?: string;
  threshold?: number;
}

/** True once the element has scrolled into view; stays true afterwards. */
export function useInView<T extends Element>({
  // Generous by design: reveal-on-scroll is a flourish, not a condition for
  // seeing content, so most realistic page lengths already read as "in view"
  // on first paint — a reader, crawler or screenshot tool that never scrolls
  // still sees real content, never a blank section.
  rootMargin = '0px 0px 1200px 0px',
  threshold = 0,
}: UseInViewOptions = {}): [React.RefObject<T>, boolean] {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            observer.disconnect();
          }
        }
      },
      { rootMargin, threshold },
    );
    observer.observe(node);

    // Safety net: never leave content permanently invisible — if the
    // observer hasn't fired shortly after mount (very tall initial layout,
    // a capture tool that never scrolls, ...), reveal it anyway.
    const fallback = window.setTimeout(() => setInView(true), 1500);

    return () => {
      observer.disconnect();
      window.clearTimeout(fallback);
    };
  }, [rootMargin, threshold]);

  return [ref, inView];
}
