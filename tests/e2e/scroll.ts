import type { Page } from '@playwright/test';

/**
 * Real scrolling input: the wheel; where there is none (mobile WebKit) the
 * page scrolls with the touchmove event the reveal listens for.
 */
export async function scrollInput(page: Page, dy: number): Promise<void> {
  try {
    await page.mouse.wheel(0, dy);
  } catch {
    await page.evaluate((d) => {
      window.dispatchEvent(new Event('touchmove'));
      window.scrollBy({ top: d, behavior: 'instant' });
    }, dy);
  }
}
