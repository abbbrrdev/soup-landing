/**
 * The Content-Security-Policy of the build holds everywhere: no violation and
 * no console error on any page, in both themes, with the opening animation and
 * through every effect a visit can trigger (scroll, theme switch, sticker
 * video). And malformed links never throw.
 */
import { expect, type Page, test } from '@playwright/test';

import { baseUrl, DATASETS, readSite, VIEWPORTS } from './datasets';
import { scrollInput } from './scroll';

interface Problems {
  violations: string[];
  errors: string[];
}

/** Collects CSP violations (from the page itself) and console errors. */
async function watch(page: Page): Promise<() => Promise<Problems>> {
  const errors: string[] = [];
  page.on('console', (m) => {
    // A broken image in the data is a 404 the data asks for, not a fault of the
    // page (acceptance.spec.ts treats it the same way); CSP is checked apart.
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.defineProperty(window, '__cspViolations', { value: seen });
    document.addEventListener('securitypolicyviolation', (e) => {
      seen.push(`${e.violatedDirective} ← ${e.blockedURI || 'inline'}`);
    });
  });
  return async () => ({
    violations: await page.evaluate(
      () => (window as unknown as { __cspViolations: string[] }).__cspViolations,
    ),
    errors,
  });
}

test('the build ships a Content-Security-Policy that allows its inline script by hash', async ({
  page,
}) => {
  await page.goto(`${baseUrl(DATASETS[0]!)}/`);
  const policy = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute('content');
  expect(policy).toContain("default-src 'self'");
  expect(policy).toMatch(/script-src 'self' 'sha256-[A-Za-z0-9+/=]+'/);
  expect(policy).toContain("object-src 'none'");
  await expect(page.locator('html')).toHaveAttribute('data-theme', /light|dark/);
});

for (const dataset of DATASETS) {
  const site = readSite(dataset.file);
  const project = site.projects[0]!;
  for (const viewport of VIEWPORTS) {
    for (const colorScheme of ['light', 'dark'] as const) {
      test(`no CSP violation, no console error: ${dataset.name} @${viewport.width} ${colorScheme}`, async ({
        page,
      }) => {
        // A whole visit, scrolled to the end: longer than one page check.
        test.setTimeout(120_000);
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme });
        const problems = await watch(page);

        // Home with the opening animation, then a real scroll to the end.
        await page.goto(`${baseUrl(dataset)}/`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(1200);
        await page.mouse.move(viewport.width / 2, viewport.height / 2);
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        for (let y = 0; y < height; y += 1000) {
          await scrollInput(page, 1000);
          await page.waitForTimeout(40);
        }
        await page.waitForTimeout(800);

        // The theme switch (pixel circle), there and back. A short scroll up
        // brings the nav back (it tucks away while scrolling down).
        await scrollInput(page, -300);
        await page.waitForTimeout(400);
        const toggle = page.locator('button[aria-label^="Switch to"]');
        await toggle.click();
        await page.waitForTimeout(900);
        await toggle.click();
        await page.waitForTimeout(900);

        // A project page, its sticker animation, and a page that is not there.
        await page.goto(`${baseUrl(dataset)}/#/projects/${project.id}`, {
          waitUntil: 'networkidle',
        });
        await page.locator('header').nth(1).hover();
        await page.waitForTimeout(600);
        await page.goto(`${baseUrl(dataset)}/#/nowhere`, { waitUntil: 'networkidle' });

        const found = await problems();
        expect(found.violations, 'CSP violations').toEqual([]);
        expect(found.errors, 'console errors').toEqual([]);
      });
    }
  }
}

test.describe('malformed links', () => {
  const dataset = DATASETS[0]!;
  const hashes = ['#%E0%A4%A', '#/projects/%E0%A4%A', '#/projects/<script>', '#p-%FF'];
  for (const hash of hashes) {
    test(`${hash}: no error, home or "not found"`, async ({ page }) => {
      const problems = await watch(page);
      await page.goto(`${baseUrl(dataset)}/${hash}`, { waitUntil: 'networkidle' });
      await expect(page.locator('#page-title')).toBeVisible();
      // Arriving by hashchange too (the home page's own listener).
      await page.goto(`${baseUrl(dataset)}/`, { waitUntil: 'networkidle' });
      await page.evaluate((h) => {
        window.location.hash = h;
      }, hash);
      await page.waitForTimeout(300);
      await expect(page.locator('#page-title')).toBeVisible();
      const found = await problems();
      expect(found.errors).toEqual([]);
      expect(found.violations).toEqual([]);
    });
  }
});
