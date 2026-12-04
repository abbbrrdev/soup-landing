/**
 * Link icons: decorative (aria-hidden, the label stays the link's name), and
 * they never push a page sideways — on the heaviest data sets at 360px, on
 * the home page and a project page with links.
 */
import { expect, type Page, test } from '@playwright/test';

import { baseUrl, DATASETS, readSite } from './datasets';

interface RawLinkProject {
  id: string;
  links?: unknown;
}

async function checkPage(page: Page, where: string): Promise<void> {
  // Every section is in (the story loads near the viewport).
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 30));
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  const report = await page.evaluate(() => {
    const icons = [...document.querySelectorAll('svg[data-link-icon]')];
    const links = icons.map((svg) => svg.closest('a'));
    return {
      icons: icons.length,
      notHidden: icons.filter((svg) => svg.getAttribute('aria-hidden') !== 'true').length,
      outsideLinks: links.filter((a) => !a).length,
      nameless: links
        .filter((a): a is HTMLAnchorElement => Boolean(a))
        .filter((a) => !(a.getAttribute('aria-label') || a.textContent || '').trim())
        .map((a) => a.href),
      unsafeWithIcon: links.filter((a) => a && !/^(https?|mailto):/.test(a.href)).length,
      scrollX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  expect(report.icons, `${where}: icons drawn`).toBeGreaterThan(0);
  expect(report.notHidden, `${where}: icons are aria-hidden`).toBe(0);
  expect(report.outsideLinks, `${where}: icons only inside links`).toBe(0);
  expect(report.nameless, `${where}: links with an icon have a name`).toEqual([]);
  expect(report.unsafeWithIcon, `${where}: no icon on a non-link`).toBe(0);
  expect(report.scrollX, `${where}: no sideways scroll`).toBeLessThanOrEqual(0);
}

for (const name of ['site', 'stress', 'synthetic40']) {
  const dataset = DATASETS.find((d) => d.name === name);
  if (!dataset) throw new Error(`${name} data set missing`);
  const withLinks = (readSite(dataset.file).projects as RawLinkProject[]).find(
    (p) => Array.isArray(p.links) && p.links.length > 0,
  );

  for (const width of [360, 1440]) {
    test(`link icons: named, hidden, no overflow (${name}, ${width}px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 360 ? 800 : 900 });
      await page.goto(`${baseUrl(dataset)}/`, { waitUntil: 'networkidle' });
      await checkPage(page, 'home');
      if (withLinks) {
        await page.goto(`${baseUrl(dataset)}/#/projects/${encodeURIComponent(withLinks.id)}`, {
          waitUntil: 'networkidle',
        });
        await checkPage(page, `project ${withLinks.id}`);
      }
    });
  }
}
