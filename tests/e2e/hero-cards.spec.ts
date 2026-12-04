/**
 * The project cards over the house (chips on phones) never collide with
 * anything: not with the sticky nav at any scroll position, not with the
 * hero's text and buttons, and never past the right edge. A card counts when
 * it is visible (opacity above a trace).
 */
import { expect, type Page, test } from '@playwright/test';

import { baseUrl, DATASETS } from './datasets';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Boxes of the cards that can be seen right now. */
async function visibleCards(page: Page): Promise<Box[]> {
  return page.locator('ul[aria-label="Projects at a glance"] li a').evaluateAll((cards) =>
    cards
      .filter((c) => {
        let el: Element | null = c;
        while (el) {
          const cs = getComputedStyle(el);
          if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) < 0.05) {
            return false;
          }
          el = el.parentElement;
        }
        return true;
      })
      .map((c) => {
        const r = c.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      }),
  );
}

async function box(page: Page, selector: string): Promise<Box> {
  const b = await page.locator(selector).first().boundingBox();
  if (!b) throw new Error(`no box for ${selector}`);
  return b;
}

for (const dataset of DATASETS) {
  for (const width of [360, 768, 1440]) {
    test(`hero cards clear the nav and the text (${dataset.name}, ${width}px)`, async ({
      page,
    }) => {
      const height = width === 360 ? 800 : width === 768 ? 1024 : 900;
      await page.setViewportSize({ width, height });
      await page.goto(`${baseUrl(dataset)}/`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(300);

      // At rest: clear of the title, the summary line and the buttons, inside the screen.
      const cards = await visibleCards(page);
      expect(cards.length).toBeGreaterThan(0);
      for (const card of cards) expect(card.x + card.width).toBeLessThanOrEqual(width);
      for (const selector of ['#page-title', 'ul[aria-label="Projects by status"]']) {
        const other = await box(page, selector);
        for (const card of cards) expect(overlaps(card, other), selector).toBe(false);
      }
      const heroButtons = page.locator('section[aria-labelledby="page-title"] [data-intro-text] a');
      for (const button of await heroButtons.all()) {
        const b = await button.boundingBox();
        if (!b || !(await button.isVisible())) continue;
        for (const card of cards) expect(overlaps(card, b), 'hero button').toBe(false);
      }

      // Scrolling the hero away: no visible card ever under the nav.
      await page.mouse.move(width / 2, height / 2);
      const heroHeight = (await box(page, 'section[aria-labelledby="page-title"]')).height;
      for (let scrolled = 0; scrolled < heroHeight; scrolled += 60) {
        await page.mouse.wheel(0, 60);
        await page.waitForTimeout(260);
        const nav = await box(page, 'header');
        for (const card of await visibleCards(page)) {
          expect(overlaps(card, nav), `card under the nav after ${scrolled + 60}px`).toBe(false);
        }
      }
    });
  }
}

// Wide screens: the stack stands on the roof but never past the right edge
// (24px clear), the turned cards included, long names too.
for (const name of ['site', 'stress']) {
  const dataset = DATASETS.find((d) => d.name === name)!;
  for (const [width, height] of [
    [1024, 768],
    [1440, 900],
    [1920, 1080],
    [2256, 1652],
    [2560, 1440],
  ] as const) {
    test(`hero cards stay inside the screen (${name}, ${width}×${height})`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(`${baseUrl(dataset)}/`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(300);
      const cards = await visibleCards(page);
      expect(cards.length).toBeGreaterThan(0);
      for (const card of cards) {
        expect(card.x).toBeGreaterThanOrEqual(0);
        expect(card.x + card.width).toBeLessThanOrEqual(width - 24 + 0.5);
      }
    });
  }
}
