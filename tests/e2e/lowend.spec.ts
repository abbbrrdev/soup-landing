/**
 * Weak phones and fast swipes (Chromium, 390×844, touch).
 *
 * - A fast swipe through the whole home page: every block is visible within
 *   150ms of entering the screen (blocks coming in during a fast scroll are
 *   shown finished, not assembled), with and without a 6× slower CPU; with
 *   the slow CPU, no long task over 100ms during the swipe.
 * - A calm scroll on a normal device still assembles blocks from particles.
 * - Lite mode (forced with ?fx=lite here): nothing is hidden for the reveal,
 *   the company name stays in CSS dots, no falling leaves or fireflies.
 */
import { type CDPSession, devices, expect, type Page, test } from '@playwright/test';

import { baseUrl, DATASETS } from './datasets';

const site = DATASETS[0]!;
const pixel = devices['Pixel 7'];

test.use({
  userAgent: pixel.userAgent,
  deviceScaleFactor: pixel.deviceScaleFactor,
  isMobile: pixel.isMobile,
  hasTouch: pixel.hasTouch,
  viewport: { width: 390, height: 844 },
});
test.skip(({ browserName }) => browserName !== 'chromium', 'CDP: Chromium only');

const LATE_MS = 150;
const LONG_TASK_MS = 100;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    ({ lateMs }) => {
      try {
        sessionStorage.setItem('intro-seen', '1');
      } catch {
        // see lib/intro
      }
      const w = window as unknown as {
        lowEnd: { late: string[]; longTasks: number[]; assembled: number; measuring: boolean };
      };
      const state = {
        late: [] as string[],
        longTasks: [] as number[],
        assembled: 0,
        measuring: false,
      };
      w.lowEnd = state;
      try {
        new PerformanceObserver((list) => {
          if (!state.measuring) return;
          for (const e of list.getEntries()) state.longTasks.push(Math.round(e.duration));
        }).observe({ type: 'longtask', buffered: false });
      } catch {
        // no long task API
      }
      // Cheap enough not to cause long tasks itself on a slow CPU: an
      // IntersectionObserver says when a block comes in, and each frame only
      // the blocks on screen are checked (class names, no layout).
      const SELECTOR = '[data-reveal], h1, h2, h3, h4, p, dl > div';
      const entered = new Map<Element, number>();
      const reported = new WeakSet<Element>();
      const ran = new WeakSet<Element>();
      const watched = new WeakSet<Element>();
      const hiddenNow = (el: Element) =>
        el.classList.contains('rv-wait') || Boolean(el.querySelector(':scope > .rv-cover'));
      const io = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (e.isIntersecting && e.boundingClientRect.height > 0) {
            if (!entered.has(e.target)) entered.set(e.target, performance.now());
          } else {
            entered.delete(e.target);
          }
        }
      });
      const scan = () => {
        document.querySelectorAll(SELECTOR).forEach((el) => {
          if (watched.has(el) || !el.closest('main, footer')) return;
          watched.add(el);
          io.observe(el);
        });
      };
      new MutationObserver(scan).observe(document, { childList: true, subtree: true });
      const tick = (now: number) => {
        for (const [el, since] of entered) {
          if (el.classList.contains('rv-run') && !ran.has(el)) {
            ran.add(el);
            state.assembled += 1;
          }
          if (!state.measuring || reported.has(el)) continue;
          if (hiddenNow(el) && now - since > lateMs) {
            reported.add(el);
            state.late.push(
              `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 30)}" ${Math.round(now - since)}ms`,
            );
          }
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    },
    { lateMs: LATE_MS },
  );
});

async function swipeToEnd(page: Page, cdp: CDPSession) {
  const vh = page.viewportSize()!.height;
  for (let i = 0; i < 80; i += 1) {
    const atEnd = await page.evaluate(
      () => scrollY + innerHeight >= document.documentElement.scrollHeight - 2,
    );
    if (atEnd) break;
    await cdp.send('Input.synthesizeScrollGesture', {
      x: 195,
      y: Math.round(vh * 0.75),
      yDistance: -Math.round(vh * 1.4),
      speed: 5000,
      gestureSourceType: 'touch',
      preventFling: false,
    });
  }
}

const lowEnd = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { lowEnd: { late: string[]; longTasks: number[]; assembled: number } })
        .lowEnd,
  );

async function open(page: Page, query = '') {
  await page.goto(`${baseUrl(site)}/${query}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
}

test('fast swipe: every block is visible within 150ms of coming in', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '?fx=full');
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => {
    (window as unknown as { lowEnd: { measuring: boolean } }).lowEnd.measuring = true;
  });
  await swipeToEnd(page, cdp);
  await page.waitForTimeout(400);
  expect((await lowEnd(page)).late).toEqual([]);
});

test('fast swipe on a 6× slower CPU: visible in time, no long task over 100ms', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const cdp = await page.context().newCDPSession(page);
  await open(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => {
    (window as unknown as { lowEnd: { measuring: boolean } }).lowEnd.measuring = true;
  });
  await swipeToEnd(page, cdp);
  await page.waitForTimeout(600);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const result = await lowEnd(page);
  expect(result.late).toEqual([]);
  expect(result.longTasks.filter((d) => d > LONG_TASK_MS)).toEqual([]);
});

test('calm scrolling on a normal device still assembles blocks', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page, '?fx=full');
  const cdp = await page.context().newCDPSession(page);
  for (let i = 0; i < 8; i += 1) {
    await cdp.send('Input.synthesizeScrollGesture', {
      x: 195,
      y: 600,
      yDistance: -300,
      speed: 400,
      gestureSourceType: 'touch',
      preventFling: true,
    });
    await page.waitForTimeout(400);
  }
  expect((await lowEnd(page)).assembled).toBeGreaterThan(3);
});

test('lite mode: nothing hidden, the name in CSS dots, no leaves or fireflies', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await open(page, '?fx=lite');
  await expect(page.locator('html')).toHaveClass(/fx-lite/);
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => {
    (window as unknown as { lowEnd: { measuring: boolean } }).lowEnd.measuring = true;
  });
  await swipeToEnd(page, cdp);
  await page.waitForTimeout(400);
  const result = await lowEnd(page);
  expect(result.late).toEqual([]);
  expect(result.assembled).toBe(0);
  await expect(page.locator('.rv-wait')).toHaveCount(0);
  await expect(page.locator('.rv-canvas')).toHaveCount(0);
  const dotName = page.locator('[data-dot-name]');
  await expect(dotName.locator('canvas')).toBeHidden();
  await expect(dotName.locator('span').first()).toBeVisible();

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(2500);
  const moving = await page.evaluate(
    () =>
      Array.from(document.querySelectorAll('[class*="leaf"], [class*="firefly"]')).filter(
        (el) => getComputedStyle(el).display !== 'none',
      ).length,
  );
  expect(moving).toBe(0);
});
