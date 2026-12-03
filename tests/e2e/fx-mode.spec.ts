/**
 * Effects on a normal desktop (1440×900, every engine): lite mode and the
 * fast-scroll rule must not switch the reveal off for ordinary scrolling.
 *
 * - Brave-like navigator (2 cores, 8 GB: Brave randomises the core count):
 *   full mode, blocks assemble.
 * - deviceMemory 2 GB: lite mode.
 * - A trackpad-like wheel scroll (gestures of 100–120px steps every 16ms,
 *   decaying like inertia, with pauses): at least 80% of the hidden text
 *   blocks and cards that come on screen assemble from particles.
 * - A rush of over 5 screens a second: blocks that come in are finished at
 *   once; after it stops, a calm scroll assembles the next ones again.
 */
import { expect, type Page, test } from '@playwright/test';

import { baseUrl, DATASETS } from './datasets';

const site = DATASETS[0]!;
const TRACKPAD = [120, 118, 115, 110, 105, 100, 90, 80, 68, 55, 42, 30, 20, 12, 6];

test.use({ viewport: { width: 1440, height: 900 } });

interface Fx {
  hidden: number[];
  ran: number[];
  entered: number[];
  enteredFast: number[];
}

async function track(page: Page, navigatorFields: { cores?: number; memory?: number }) {
  await page.addInitScript((fields) => {
    if (fields.cores !== undefined) {
      Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', {
        get: () => fields.cores,
        configurable: true,
      });
    }
    if (fields.memory !== undefined) {
      Object.defineProperty(Navigator.prototype, 'deviceMemory', {
        get: () => fields.memory,
        configurable: true,
      });
    }
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {
      // see lib/intro
    }
    // Text blocks and cards only (pictures dissolve with a cover instead).
    const ids = new WeakMap<Element, number>();
    const hidden = new Set<number>();
    const ran = new Set<number>();
    const entered = new Set<number>();
    const enteredFast = new Set<number>();
    let next = 0;
    const idOf = (el: Element) => {
      let id = ids.get(el);
      if (id === undefined) {
        id = next++;
        ids.set(el, id);
      }
      return id;
    };
    const waiting = new Set<HTMLElement>();
    new MutationObserver((records) => {
      for (const r of records) {
        const el = r.target;
        if (!(el instanceof HTMLElement)) continue;
        if (el.classList.contains('rv-wait')) {
          hidden.add(idOf(el));
          waiting.add(el);
        }
        if (el.classList.contains('rv-run')) ran.add(idOf(el));
      }
    }).observe(document, { attributes: true, attributeFilter: ['class'], subtree: true });
    const w = window as unknown as { fx: { [k in keyof Fx]: Set<number> }; fxRush: boolean };
    w.fx = { hidden, ran, entered, enteredFast };
    w.fxRush = false;
    const tick = () => {
      const vh = innerHeight;
      for (const el of waiting) {
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.top < vh && r.bottom > 0) {
          const id = idOf(el);
          entered.add(id);
          if (w.fxRush) enteredFast.add(id);
          waiting.delete(el);
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, navigatorFields);
}

const fx = (page: Page): Promise<Fx> =>
  page.evaluate(() => {
    const f = (window as unknown as { fx: { [k in keyof Fx]: Set<number> } }).fx;
    return {
      hidden: [...f.hidden],
      ran: [...f.ran],
      entered: [...f.entered],
      enteredFast: [...f.enteredFast],
    };
  });

async function open(page: Page, query = '') {
  await page.goto(`${baseUrl(site)}/${query}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.mouse.move(720, 450);
}

const atEnd = (page: Page) =>
  page.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 4);

async function trackpadGesture(page: Page) {
  for (const dy of TRACKPAD) {
    await page.mouse.wheel(0, dy);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(350);
}

test('Brave-like navigator (2 cores, 8 GB): full mode, blocks assemble', async ({ page }) => {
  test.setTimeout(90_000);
  const info: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'info' && m.text().startsWith('[fx]')) info.push(m.text());
  });
  await track(page, { cores: 2, memory: 8 });
  await open(page, '?fx=debug');
  // The frame-rate check runs at rest once the hero is painted.
  await expect.poll(() => info.length, { timeout: 15_000 }).toBe(1);
  expect(info[0]).toMatch(/^\[fx\] full: /);
  await expect(page.locator('html')).not.toHaveClass(/fx-lite/);
  for (let i = 0; i < 6; i += 1) await trackpadGesture(page);
  await page.waitForTimeout(800);
  expect((await fx(page)).ran.length).toBeGreaterThan(3);
});

test('deviceMemory 2 GB: lite mode', async ({ page }) => {
  await track(page, { cores: 8, memory: 2 });
  await open(page);
  await expect(page.locator('html')).toHaveClass(/fx-lite/);
});

test('trackpad scroll top to bottom: at least 80% of blocks assemble', async ({ page }) => {
  test.setTimeout(120_000);
  await track(page, { cores: 2, memory: 8 });
  await open(page);
  for (let g = 0; g < 120 && !(await atEnd(page)); g += 1) await trackpadGesture(page);
  await page.waitForTimeout(1200);
  const result = await fx(page);
  const came = result.entered.filter((id) => result.hidden.includes(id));
  const assembled = came.filter((id) => result.ran.includes(id));
  expect(came.length).toBeGreaterThan(10);
  expect(assembled.length / came.length).toBeGreaterThanOrEqual(0.8);
});

test('a rush over 5 screens/s shows blocks finished; a calm scroll after it assembles', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await track(page, { cores: 2, memory: 8 });
  await open(page);
  // About 5 screens' worth at over 5 screens a second, from a little way down.
  for (let g = 0; g < 2; g += 1) await trackpadGesture(page);
  await page.evaluate(() => {
    (window as unknown as { fxRush: boolean }).fxRush = true;
  });
  const startY = await page.evaluate(() => scrollY);
  const t0 = Date.now();
  for (let i = 0; i < 15; i += 1) {
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(16);
  }
  const rushDistance = (await page.evaluate(() => scrollY)) - startY;
  const rushSecs = (Date.now() - t0) / 1000;
  await page.evaluate(() => {
    (window as unknown as { fxRush: boolean }).fxRush = false;
  });
  expect(rushDistance / rushSecs / 900).toBeGreaterThan(5);
  await page.waitForTimeout(800);
  const rush = await fx(page);
  const inRush = rush.enteredFast.filter((id) => rush.hidden.includes(id));
  expect(inRush.length).toBeGreaterThan(3);
  expect(inRush.filter((id) => rush.ran.includes(id)).length).toBeLessThanOrEqual(
    Math.floor(inRush.length * 0.2),
  );
  // Calm again: the next blocks assemble.
  for (let g = 0; g < 6 && !(await atEnd(page)); g += 1) await trackpadGesture(page);
  await page.waitForTimeout(1200);
  const after = await fx(page);
  const ranAfter = after.ran.filter((id) => !rush.ran.includes(id));
  expect(ranAfter.length).toBeGreaterThan(2);
});
