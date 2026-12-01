/**
 * The opening animation: once per visit on the home page, over a page that is
 * already complete, gone within 1.2s, never in the way.
 */
import { expect, test } from '@playwright/test';

import { baseUrl, DATASETS, readSite } from './datasets';

const dataset = DATASETS[0]!;
const site = readSite(dataset.file);
const home = `${baseUrl(dataset)}/`;
const intro = '[data-intro]';

test.use({ viewport: { width: 1440, height: 900 } });

test('plays on the first visit, over the full page, and is gone within 1.2s', async ({ page }) => {
  await page.goto(home);
  await expect(page.locator(intro)).toHaveCount(1);
  const shownAt = Date.now();
  // The page is rendered under it right away: company and every project.
  await expect(page.locator('#page-title')).toContainText(site.company.name);
  await expect(page.locator('#projects article')).toHaveCount(site.projects.length);
  await expect(page.locator(intro)).toHaveCount(0, { timeout: 1500 });
  expect(Date.now() - shownAt).toBeLessThan(1500);
  // The hero text it assembled is plain text again.
  await expect(page.locator('.rv-wait, .rv-run')).toHaveCount(0, { timeout: 1000 });
  await expect(page.locator('.rv-cover')).toHaveCount(0);
});

test('lets the pointer through after 300ms; a click skips it', async ({ page }) => {
  await page.goto(home);
  const cover = page.locator(intro);
  await expect(cover).toHaveCount(1);
  await expect(cover).toHaveCSS('pointer-events', 'none', { timeout: 500 });
  await page.mouse.click(5, 450);
  await expect(cover).toHaveCount(0, { timeout: 200 });
  await expect(page.locator('.rv-wait, .rv-run')).toHaveCount(0, { timeout: 1000 });
});

test('once per visit: not again after a reload', async ({ page }) => {
  await page.goto(home);
  await expect(page.locator(intro)).toHaveCount(0, { timeout: 1500 });
  await page.reload();
  await page.waitForSelector('#page-title');
  await page.waitForTimeout(200);
  await expect(page.locator(intro)).toHaveCount(0);
});

test('not on a deep link to a project', async ({ page }) => {
  await page.goto(`${home}#/projects/${site.projects[0]!.id}`);
  await page.waitForSelector('#page-title');
  await page.waitForTimeout(200);
  await expect(page.locator(intro)).toHaveCount(0);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('no opening animation', async ({ page }) => {
    await page.goto(home);
    await page.waitForSelector('#page-title');
    await page.waitForTimeout(200);
    await expect(page.locator(intro)).toHaveCount(0);
  });
});

test('site.json failing: the error screen at once, no opening animation', async ({ page }) => {
  await page.route('**/site.json', (route) => route.fulfill({ status: 500, body: 'nope' }));
  await page.goto(home);
  await expect(page.locator('main')).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page.locator(intro)).toHaveCount(0);
  await expect(page.locator('#projects')).toHaveCount(0);
});

test('static mode (a very tall viewport) never shows it', async ({ page }) => {
  await page.goto(home);
  await expect(page.locator(intro)).toHaveCount(1);
  // A viewport stretched to the page height switches to static mode: the cover goes.
  await page.setViewportSize({ width: 1440, height: 6000 });
  await expect(page.locator(intro)).toHaveCount(0, { timeout: 300 });
  await expect(page.locator('.rv-wait, .rv-run')).toHaveCount(0);
});
