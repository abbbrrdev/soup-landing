import { useEffect, useState } from 'react';

import { afterFirstScreen } from './afterFirstScreen';

/** True once the first screen has been painted (see afterFirstScreen) and the browser is idle. */
export function useAfterIdle(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    let idle = 0;
    afterFirstScreen.then(() => {
      if (cancelled) return;
      const done = () => !cancelled && setReady(true);
      if (typeof window.requestIdleCallback === 'function') {
        idle = window.requestIdleCallback(done, { timeout: 2000 });
      } else {
        idle = window.setTimeout(done, 200);
      }
    });
    return () => {
      cancelled = true;
      if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle);
      window.clearTimeout(idle);
    };
  }, []);
  return ready;
}
