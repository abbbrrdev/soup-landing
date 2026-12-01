/**
 * Acceptance on static hosting, run on every data set at every width: the
 * page opens, shows the company and every project, each project
 * page shows name + summary, no JS errors, no failed build requests, no
 * requests outside 127.0.0.1, data HTML / javascript: links stay inert,
 * no horizontal scroll, no "null"/"undefined" text.
 */
import { expect, type Page, test } from '@playwright/test';

import { baseUrl, type Dataset, DATASETS, readSite, squash, VIEWPORTS } from './datasets';

const PUBLIC_SITE = readSite('public/site.json');

/** Records everything acceptance cares about while a page is open. */
function watch(page: Page, dataset: Dataset) {
  const errors: string[] = [];
  const failed: string[] = [];
  const outside: string[] = [];
  const origin = baseUrl(dataset);
  // Images named in the data may legitimately be missing; they are not files of the build.
  const dataImages = readSite(dataset.file)
    .projects.map((p) => (typeof p.image === 'string' ? p.image.replace(/^\.\//, '') : ''))
    .filter(Boolean);
  const isDataImage = (url: string) => dataImages.some((img) => url.endsWith(img));

  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  page.on('request', (r) => {
    const url = r.url();
    if (!url.startsWith(origin) && !url.startsWith('data:') && !url.startsWith('blob:')) {
      outside.push(url);
    }
  });
  page.on('requestfailed', (r) => {
    if (!isDataImage(r.url())) failed.push(`failed ${r.url()}`);
  });
  page.on('response', (r) => {
    if (r.status() >= 400 && !isDataImage(r.url())) failed.push(`${r.status()} ${r.url()}`);
  });
  return { errors, failed, outside };
}

async function pageFacts(page: Page) {
  return page.evaluate(() => ({
    text: document.body.innerText,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    title: document.title,
    jsLinks: [...document.querySelectorAll('a[href]')].filter((a) =>
      /^\s*(javascript|data|vbscript):/i.test(a.getAttribute('href') ?? ''),
    ).length,
    // Tags that only data could have injected (the app never renders these).
    injected: document.querySelectorAll(
      'body b, body i, body script, body img[onerror], body iframe',
    ).length,
  }));
}

for (const dataset of DATASETS) {
  const site = readSite(dataset.file);

  test.describe(`acceptance: static hosting (${dataset.name})`, () => {
    for (const viewport of VIEWPORTS) {
      test(`home at ${viewport.width}px`, async ({ page }) => {
        await page.setViewportSize(viewport);
        const log = watch(page, dataset);
        await page.goto(`${baseUrl(dataset)}/`, { waitUntil: 'networkidle' });
        await expect(page.locator('#page-title')).toBeVisible();

        const facts = await pageFacts(page);
        const text = squash(facts.text);
        expect(text).toContain(squash(site.company.name));
        for (const p of site.projects) expect(text, `project ${p.id}`).toContain(squash(p.name));

        if (dataset.name !== 'site') {
          // Nothing from the public site.json may remain when the data is replaced.
          for (const p of PUBLIC_SITE.projects) expect(text).not.toContain(p.name);
          expect(text).not.toContain(String(PUBLIC_SITE.company.tagline));
        }

        expect(facts.overflow, 'horizontal scroll').toBeLessThanOrEqual(0);
        expect(text).not.toMatch(/\bnull\b|\bundefined\b/);
        expect(facts.jsLinks, 'clickable javascript: links').toBe(0);
        expect(facts.injected, 'HTML from data rendered as elements').toBe(0);
        expect(facts.title).not.toBe('XSS');
        expect(log.errors).toEqual([]);
        expect(log.failed).toEqual([]);
        expect(log.outside).toEqual([]);
      });
    }

    for (const width of [360, 1440]) {
      test(`every project page at ${width}px`, async ({ page }) => {
        test.setTimeout(120_000);
        await page.setViewportSize({ width, height: 900 });
        const log = watch(page, dataset);
        await page.goto(`${baseUrl(dataset)}/`, { waitUntil: 'networkidle' });

        for (const p of site.projects) {
          await page.goto(`${baseUrl(dataset)}/#/projects/${encodeURIComponent(p.id)}`);
          await expect(page.locator('h1#page-title')).toContainText(squash(p.name).slice(0, 60));
          const facts = await pageFacts(page);
          const text = squash(facts.text);
          if (typeof p.summary === 'string' && p.summary.trim()) {
            expect(text, `summary of ${p.id}`).toContain(squash(p.summary));
          }
          expect(facts.overflow, `horizontal scroll on ${p.id}`).toBeLessThanOrEqual(0);
          expect(text, p.id).not.toMatch(/\bnull\b|\bundefined\b/);
          expect(facts.jsLinks, p.id).toBe(0);
          expect(facts.injected, p.id).toBe(0);
        }
        expect(log.errors).toEqual([]);
        expect(log.failed).toEqual([]);
        expect(log.outside).toEqual([]);
      });
    }

    test('unknown project id shows "not found"', async ({ page }) => {
      await page.goto(`${baseUrl(dataset)}/#/projects/no-such-project-here`);
      await expect(page.locator('h1#page-title')).toHaveText('Page not found');
    });
  });
}
