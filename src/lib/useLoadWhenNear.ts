import { useEffect, useRef, useState } from 'react';

import { afterFirstScreen } from './afterFirstScreen';

/**
 * Within this distance of the viewport (above and below, in viewport heights)
 * a picture starts loading: at a brisk scroll it is ready before it comes in.
 * The browsers' own loading="lazy" distance is not used for this: it differs
 * from engine to engine (Firefox's is short), so pictures came in late there.
 */
export const LOAD_AHEAD = '150%';

/**
 * For pictures below the first screen: true once the first screen is on
 * screen (afterFirstScreen) AND the element is within `margin` of the
 * viewport; stays true afterwards. Far-down pictures are not part of the
 * first load; until then the caller shows the picture's tiny preview.
 */
export function useLoadWhenNear<T extends Element>(
  margin = LOAD_AHEAD,
): [React.RefCallback<T>, boolean] {
  const [firstScreen, setFirstScreen] = useState(false);
  const [node, setNode] = useState<T | null>(null);
  const [near, setNear] = useState(false);
  const ref = useRef<React.RefCallback<T>>((el) => setNode(el));

  useEffect(() => {
    let cancelled = false;
    void afterFirstScreen.then(() => !cancelled && setFirstScreen(true));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!firstScreen || near || !node) return;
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
  }, [firstScreen, near, node, margin]);

  return [ref.current, firstScreen && near];
}
