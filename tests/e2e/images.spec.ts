/**
 * Pictures below the first screen are ready before they are needed, in every
 * engine: scrolled at about one screen per second, every chapter window,
 * decor picture and ink drawing is fully loaded (complete, with a real size,
 * not its preview) no later than 300ms after it enters the viewport. Each
 * picture response is held back 150ms, like a real network (the live copy on
 * GitHub Pages), so the browser's own lazy-loading distance shows.
 */
import { expect, test } from '@playwright/test';

import { baseUrl, DATASETS } from './datasets';

const site = DATASETS[0]!;
const LATE_MS = 300;
const NETWORK_MS = 150;

test.use({ viewport: { width: 1440, height: 900 } });

test('scrolling at a screen per second: every picture is loaded within 300ms of coming in', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.route(/\.(webp|avif|png|jpe?g)(\?.*)?$/, async (route) => {
    await new Promise((r) => setTimeout(r, NETWORK_MS));
    await route.continue();
  });
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {
      // see lib/intro
    }
    const entered = new Map<string, number>();
    const ready = new Map<string, number>();
    const keyOf = new WeakMap<Element, string>();
    const count = new Map<string, number>();
    /** A stable key per picture slot, kept when a placeholder becomes the <img>. */
    const key = (el: Element): string => {
      const known = keyOf.get(el);
      if (known) return known;
      const box = el.closest('[data-reveal="image"], figure, [data-decor]') ?? el;
      const top = Math.round(box.getBoundingClientRect().top + scrollY);
      const name = el.getAttribute('data-decor') ?? 'image';
      const k = `${name}@${top}`;
      count.set(k, (count.get(k) ?? 0) + 1);
      keyOf.set(el, k);
      return k;
    };
    const isReady = (el: Element): boolean =>
      el instanceof HTMLImageElement &&
      el.complete &&
      el.naturalWidth > 0 &&
      !!el.currentSrc &&
      !el.currentSrc.startsWith('data:');
    const sample = () => {
      const now = performance.now();
      const vh = innerHeight;
      document
        .querySelectorAll('main [data-decor], main [data-reveal="image"] img')
        .forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          if (getComputedStyle(el).display === 'none') return;
          const k = key(el);
          const inView = r.top < vh && r.bottom > 0;
          if (inView && !entered.has(k)) entered.set(k, now);
          if (isReady(el) && !ready.has(k)) ready.set(k, now);
        });
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    Object.assign(window, {
      pictureTimes: () =>
        [...entered].map(([k, t]) => ({ k, late: (ready.get(k) ?? Infinity) - t })),
    });
  });
  // Scrolling starts as soon as the page is there, as a visitor would.
  await page.goto(`${baseUrl(site)}/`, { waitUntil: 'load' });
  await page.locator('main h2').first().waitFor();
  await page.mouse.move(720, 450);
  // ~1 screen (900px) per second: 90px every 100ms, down to the footer.
  await page.locator('footer').waitFor();
  for (let i = 0; i < 400; i += 1) {
    await page.mouse.wheel(0, 90);
    await page.waitForTimeout(100);
    const atEnd = await page.evaluate(
      () => scrollY + innerHeight >= document.documentElement.scrollHeight - 2,
    );
    if (atEnd) break;
  }
  await page.waitForTimeout(600);
  const times = await page.evaluate(() =>
    (window as unknown as { pictureTimes: () => { k: string; late: number }[] }).pictureTimes(),
  );
  expect(times.length, 'pictures seen on the way down').toBeGreaterThan(8);
  const late = times.filter((t) => t.late > LATE_MS).map((t) => `${t.k}: ${Math.round(t.late)}ms`);
  expect(late).toEqual([]);
});
