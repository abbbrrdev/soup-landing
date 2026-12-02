/**
 * Resolves once the first screen is really on screen: the largest picture
 * (the hero) has been painted — or, where the browser cannot report that,
 * shortly after the load event. Everything optional (scene sprites, the
 * sections below the fold) waits for it, so nothing competes with the hero.
 *
 * The window load event alone is too early: this is a client-rendered page,
 * and the hero picture only exists after site.json has arrived.
 *
 * The visitor scrolling (or pressing a key) also ends the wait: the first
 * screen has been seen, and what is below is needed now. Browsers stop
 * reporting LCP at the first input, so a quick scroller would otherwise wait
 * for the fallback — pictures standing as previews, the sections below
 * arriving late and pushing the page.
 */

/** Without an image LCP report (no hero picture, or no support), give up waiting after this. */
const FALLBACK_MS = 2500;
const NO_SUPPORT_MS = 300;

export const afterFirstScreen: Promise<void> = new Promise((resolve) => {
  if (typeof window === 'undefined') return;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    // Let that frame be painted first.
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  };

  const supported =
    typeof PerformanceObserver !== 'undefined' &&
    PerformanceObserver.supportedEntryTypes?.includes('largest-contentful-paint');
  if (supported) {
    const po = new PerformanceObserver((list) => {
      const image = list
        .getEntries()
        .some((e) => 'element' in e && e.element instanceof HTMLImageElement);
      if (image) {
        po.disconnect();
        finish();
      }
    });
    po.observe({ type: 'largest-contentful-paint', buffered: true });
  }

  const INPUT = ['wheel', 'touchmove', 'keydown', 'scroll'] as const;
  const onInput = () => {
    INPUT.forEach((type) => window.removeEventListener(type, onInput));
    finish();
  };
  INPUT.forEach((type) => window.addEventListener(type, onInput, { passive: true }));

  const onLoad = () => window.setTimeout(finish, supported ? FALLBACK_MS : NO_SUPPORT_MS);
  if (document.readyState === 'complete') onLoad();
  else window.addEventListener('load', onLoad, { once: true });
});
