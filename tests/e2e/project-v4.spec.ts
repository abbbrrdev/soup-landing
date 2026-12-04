/**
 * Project page: five or more features become the "pick one" explorer on wide
 * screens (driven by plain scrolling and by its buttons) and a numbered list
 * on phones; two to four stay steps.
 */
import { expect, test } from '@playwright/test';

import { baseUrl, DATASETS, readSite } from './datasets';

const real = DATASETS[0]!;
const site = readSite(real.file) as unknown as {
  projects: { id: string; features?: unknown[] }[];
};
const many = site.projects.find((p) => (p.features?.length ?? 0) >= 5);
const few = site.projects.find((p) => {
  const n = p.features?.length ?? 0;
  return n >= 2 && n <= 4;
});

test.describe('feature explorer', () => {
  test.skip(!many, 'no project with five or more features in the data');

  test('wide: scroll and buttons pick the feature', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${baseUrl(real)}/#/projects/${many!.id}`, { waitUntil: 'networkidle' });
    const section = page.locator('section[aria-labelledby="features-title"]');
    const picks = section.locator('ol button');
    await expect(picks).toHaveCount(many!.features!.length);
    await expect(picks.first()).toHaveAttribute('aria-current', 'step');

    // Plain scrolling through the section moves the active feature.
    await section.evaluate((el: HTMLElement) => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: top + (el.offsetHeight - window.innerHeight) * 0.55,
        behavior: 'instant',
      });
    });
    await expect(picks.first()).not.toHaveAttribute('aria-current', 'step');

    // A button (keyboard) scrolls to its feature.
    await picks.nth(1).focus();
    await page.keyboard.press('Enter');
    await expect(picks.nth(1)).toHaveAttribute('aria-current', 'step');
  });

  test('narrow: a plain numbered list of every feature', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`${baseUrl(real)}/#/projects/${many!.id}`, { waitUntil: 'networkidle' });
    const section = page.locator('section[aria-labelledby="features-title"]');
    await expect(section.locator('button')).toHaveCount(0);
    await expect(section.locator('ol > li')).toHaveCount(many!.features!.length);
  });
});

test('two to four features stay steps, no explorer', async ({ page }) => {
  test.skip(!few, 'no project with two to four features in the data');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseUrl(real)}/#/projects/${few!.id}`, { waitUntil: 'networkidle' });
  const section = page.locator('section[aria-labelledby="features-title"]');
  await expect(section.locator('button')).toHaveCount(0);
  await expect(section.locator('ol > li')).toHaveCount(few!.features!.length);
});
