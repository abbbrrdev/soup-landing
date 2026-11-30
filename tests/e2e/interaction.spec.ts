/** Extras: search and filters, keyboard use with a visible focus, parent/child links. */
import { expect, test } from '@playwright/test';
import { DATASETS, baseUrl, readSite } from './datasets';

const synthetic = DATASETS.find((d) => d.name === 'synthetic40');
const real = DATASETS.find((d) => d.name === 'site');
if (!synthetic || !real) throw new Error('datasets missing');

test.describe('search and filters', () => {
  test('all projects show by default; search, status and clear work on 40 projects', async ({
    page,
  }) => {
    const total = readSite(synthetic.file).projects.length;
    await page.goto(`${baseUrl(synthetic)}/`, { waitUntil: 'networkidle' });
    const cards = page.locator('#projects article');
    await expect(cards).toHaveCount(total);
    await expect(page.getByText(`Showing all ${total} projects`)).toBeVisible();

    await page.getByLabel('Search').fill('Synthetic Project 17');
    await expect(cards).toHaveCount(1);
    await expect(page.getByText(`Showing 1 of ${total} projects`)).toBeVisible();
    expect(new URL(page.url()).hash).toBe('');

    await page.getByLabel('Search').fill('no project has this text');
    await expect(cards).toHaveCount(0);
    await expect(page.getByText('No projects match these filters.')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(cards).toHaveCount(total);

    await page.getByRole('button', { name: /^Beta/ }).click();
    const betaCount = await cards.count();
    expect(betaCount).toBeGreaterThan(0);
    expect(betaCount).toBeLessThan(total);
    await expect(page.locator('#status-released')).toHaveCount(0);
  });

  test('a map link to a filtered-out card clears the filters and lands on it', async ({ page }) => {
    await page.goto(`${baseUrl(real)}/`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /^In development/ }).click();
    await expect(page.locator('#p-soup-cli')).toHaveCount(0);
    await page.locator('a[href="#p-soup-cli"]').first().click();
    await expect(page.locator('#p-soup-cli')).toBeVisible();
    await expect(page.locator('#projects article')).toHaveCount(
      readSite(real.file).projects.length,
    );
  });
});

test.describe('keyboard', () => {
  test('every focusable element on the home page shows a visible focus ring', async ({ page }) => {
    await page.goto(`${baseUrl(real)}/`, { waitUntil: 'networkidle' });
    const seen = new Set<string>();
    for (let i = 0; i < 80; i += 1) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const style = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return {
          key: `${el.tagName}:${el.textContent?.trim().slice(0, 40)}:${el.getAttribute('href')}`,
          ring: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0,
          onScreen: r.width > 0 && r.height > 0,
        };
      });
      if (!info) break;
      if (seen.has(info.key)) break; // wrapped around
      seen.add(info.key);
      expect(info.ring, `focus ring on ${info.key}`).toBe(true);
      expect(info.onScreen, `focused element visible: ${info.key}`).toBe(true);
    }
    expect(seen.size).toBeGreaterThan(10);
  });

  test('Enter on "Read more" opens the project page and focuses its heading', async ({ page }) => {
    await page.goto(`${baseUrl(real)}/`, { waitUntil: 'networkidle' });
    await page.locator('a[href="#/projects/soup-cli"]').focus();
    await page.keyboard.press('Enter');
    const heading = page.locator('h1#page-title');
    await expect(heading).toBeFocused();
    await expect(heading).toContainText('Soup CLI');
  });

  test('project page links to its parent and the parent lists its children', async ({ page }) => {
    await page.goto(`${baseUrl(real)}/#/projects/layer-streaming`);
    await page.getByRole('link', { name: 'Soup CLI' }).first().click();
    await expect(page.locator('h1#page-title')).toContainText('Soup CLI');
    await expect(page.getByRole('link', { name: 'Layer streaming' }).first()).toBeVisible();
  });
});
