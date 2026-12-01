import { useEffect, useRef, useState } from 'react';

import { useAfterIdle } from './useAfterIdle';

/**
 * For decorative pictures: true once the page has loaded and gone idle AND the
 * element is within `margin` of the viewport; stays true afterwards. Tighter
 * than native loading="lazy" (which, on a fast connection, starts ~2500px
 * early), so decor far down the page is not part of the first load. Until
 * then the caller shows the picture's tiny preview.
 */
export function useLoadWhenNear<T extends Element>(
  margin = '600px',
): [React.RefCallback<T>, boolean] {
  const idle = useAfterIdle();
  const [node, setNode] = useState<T | null>(null);
  const [near, setNear] = useState(false);
  const ref = useRef<React.RefCallback<T>>((el) => setNode(el));

  useEffect(() => {
    if (!idle || near || !node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: `${margin} 0px ${margin} 0px` },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [idle, near, node, margin]);

  return [ref.current, idle && near];
}
