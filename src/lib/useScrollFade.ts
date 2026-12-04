import { type RefObject, useEffect } from 'react';

/**
 * A one-line box that scrolls sideways when its text does not fit: marks it
 * `data-fade="end"` while there is more text to the right (and "start" /
 * "both" once scrolled), so CSS can fade the cut edge. Nothing is set when
 * everything fits. A box that scrolls also becomes a tab stop, so the
 * keyboard can scroll it too.
 */
export function useScrollFade(ref: RefObject<HTMLElement>, content: string): void {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 1) {
        el.removeAttribute('data-fade');
        el.removeAttribute('tabindex');
        return;
      }
      el.tabIndex = 0;
      // RTL scrolls to negative values; the command is always LTR, but be safe.
      const x = Math.abs(el.scrollLeft);
      const start = x > 1;
      const end = x < max - 1;
      el.setAttribute('data-fade', start && end ? 'both' : start ? 'start' : 'end');
    };
    update();
    void document.fonts?.ready.then(update);
    el.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, [ref, content]);
}
