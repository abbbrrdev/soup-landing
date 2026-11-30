import { useEffect, useState } from 'react';

/** True once the page has loaded and the browser is idle. */
export function useAfterIdle(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    let idle = 0;
    const go = () => {
      const done = () => !cancelled && setReady(true);
      if (typeof window.requestIdleCallback === 'function') {
        idle = window.requestIdleCallback(done, { timeout: 2000 });
      } else {
        idle = window.setTimeout(done, 200);
      }
    };
    if (document.readyState === 'complete') go();
    else window.addEventListener('load', go, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener('load', go);
      if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle);
      window.clearTimeout(idle);
    };
  }, []);
  return ready;
}
