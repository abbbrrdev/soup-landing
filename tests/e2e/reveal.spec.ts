/**
 * The reveal (blocks assembling from micro-particles as they scroll in) never
 * takes back what the visitor has already seen: no block is ever visible and
 * then hidden again. Every frame, each block inside the viewport is sampled:
 * "shown" (plain), "hidden" (masked or covered, waiting) or "assembling".
 * A block once shown must stay shown. Scrolled by real input in 200px steps,
 * down and back up; also after a reload in the middle of the page (the browser
 * restores the scroll position before any input).
 */
import { expect, type Page, test } from '@playwright/test';

import { baseUrl, DATASETS } from './datasets';
import { scrollInput } from './scroll';

const site = DATASETS[0]!;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {
      // see lib/intro
    }
    const SELECTOR = '[data-reveal], h1, h2, h3, h4, p, dl > div';
    const ids = new WeakMap<Element, number>();
    const last = new Map<number, string>();
    const names = new Map<number, string>();
    const broken: string[] = [];
    const reported = new Set<number>();
    const assembled = new Set<number>();
    let next = 0;
    const stateOf = (el: HTMLElement): string => {
      if (el.querySelector(':scope > canvas.rv-cover')) return 'hidden';
      if (el.classList.contains('rv-run')) return 'assembling';
      if (el.classList.contains('rv-wait')) return 'hidden';
      for (let e: Element | null = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return 'hidden';
      }
      return 'shown';
    };
    const sample = () => {
      const vh = window.innerHeight;
      document.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => {
        if (!el.closest('main, footer') || el.closest('[data-reveal-skip], nav')) return;
        const r = el.getBoundingClientRect();
        if (r.height === 0 || r.bottom <= 0 || r.top >= vh) return;
        let id = ids.get(el);
        if (id === undefined) {
          id = next++;
          ids.set(el, id);
          names.set(
            id,
            `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 40)}"`,
          );
        }
        const now = stateOf(el);
        if (now === 'assembling') assembled.add(id);
        const before = last.get(id);
        if (before === 'shown' && now !== 'shown' && !reported.has(id)) {
          reported.add(id);
          broken.push(`${names.get(id)}: shown → ${now} at scrollY ${Math.round(scrollY)}`);
        }
        // Once shown, a block's record stays "shown".
        if (before !== 'shown') last.set(id, now);
      });
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    Object.assign(window, { revealBroken: broken, revealAssembled: assembled });
  });
});

const broken = (page: Page) =>
  page.evaluate(() => (window as unknown as { revealBroken: string[] }).revealBroken);

async function scrollStep(page: Page, dy: number) {
  await scrollInput(page, dy);
  await page.waitForTimeout(250);
}

test('scrolling down and back up: no block is shown and then hidden', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(`${baseUrl(site)}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const size = page.viewportSize()!;
  await page.mouse.move(size.width / 2, size.height / 2);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 200) await scrollStep(page, 200);
  for (let y = 0; y < 2000; y += 200) await scrollStep(page, -200);
  await page.waitForTimeout(1200);
  expect(await broken(page)).toEqual([]);
  // The reveal is still on: blocks below the first screen did assemble.
  const assembled = await page.evaluate(
    () => (window as unknown as { revealAssembled: Set<number> }).revealAssembled.size,
  );
  expect(assembled).toBeGreaterThan(10);
});

test('a reload in the middle of the page, then scrolling: nothing seen is hidden', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto(`${baseUrl(site)}/`, { waitUntil: 'networkidle' });
  // Scrolled without the input the reveal waits for (a scrollbar drag, a restored position).
  await page.evaluate(() => window.scrollTo({ top: 2400, behavior: 'instant' }));
  await page.waitForTimeout(600);
  // Back up a screen, still without input: the blocks seen just now are below the viewport.
  await page.evaluate(() => window.scrollBy({ top: -window.innerHeight, behavior: 'instant' }));
  await page.waitForTimeout(400);
  const size = page.viewportSize()!;
  await page.mouse.move(size.width / 2, size.height / 2);
  for (let i = 0; i < 12; i += 1) await scrollStep(page, 200);
  await page.waitForTimeout(1200);
  expect(await broken(page)).toEqual([]);
});
