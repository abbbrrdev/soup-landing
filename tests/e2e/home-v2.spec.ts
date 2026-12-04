/**
 * The detailed home page (statement, map, chapters, link catalogue, call to
 * action) on every data set at phone and desktop width: built only from the
 * data, nothing empty, nothing clickable that should not be.
 */
import { expect, test } from '@playwright/test';

import { baseUrl, DATASETS, readSite, squash } from './datasets';

interface RawExtra {
  featured?: unknown;
  install?: unknown;
  status?: unknown;
  tags?: unknown;
}

const hasInstall = (p: RawExtra) =>
  (typeof p.install === 'string' && p.install.length > 0) ||
  (Array.isArray(p.install) && p.install.some((c) => typeof c === 'string' && c.trim()));

for (const dataset of DATASETS) {
  const site = readSite(dataset.file);
  const raw = site.projects as ((typeof site.projects)[number] & RawExtra)[];
  const featured = raw.filter((p) => p.featured === true).length;
  const chapters = raw.length <= 6 ? raw.length : Math.min(6, featured);
  const hasCta = raw.some(hasInstall);

  for (const width of [360, 1440]) {
    test.describe(`${dataset.name} @${width}`, () => {
      test.use({ viewport: { width, height: width === 360 ? 800 : 900 } });

      test('chapters, map, catalogue and call to action', async ({ page }) => {
        await page.goto(`${baseUrl(dataset)}/`, { waitUntil: 'networkidle' });

        // Chapters: one per project (≤ 6) or per featured project, each titled with a project name.
        const titles = page.locator('section[aria-labelledby="chapters-title"] article h3');
        await expect(titles).toHaveCount(chapters);
        const names = raw.map((p) => squash(p.name));
        for (const title of await titles.allTextContents()) {
          expect(names.some((n) => squash(title).startsWith(n))).toBe(true);
        }

        // Projects stack: one card per project; picking another one changes the panel.
        const map = page.locator('section[aria-labelledby="map-title"]');
        const cards = map.locator('ul[aria-label="Projects"] > li > button');
        await expect(cards).toHaveCount(raw.length);
        if (raw.length > 1) {
          const name = map.locator('#stack-panel h3');
          const before = await name.textContent();
          const attr = width >= 768 ? 'aria-selected' : 'aria-expanded';
          const states = await cards.evaluateAll(
            (els, a) => els.map((e) => e.getAttribute(a)),
            attr,
          );
          const other = cards.nth(states.indexOf('false'));
          await other.click();
          await expect(other).toHaveAttribute(attr, 'true');
          expect(await name.textContent()).not.toBe(before);
        }

        // Nowhere a javascript:/data: link; every external link opens safely.
        await expect(page.locator('a[href^="javascript:" i], a[href^="data:" i]')).toHaveCount(0);
        const external = page.locator('a[target="_blank"]');
        for (const rel of await external.evaluateAll((els) =>
          els.map((e) => e.getAttribute('rel')),
        )) {
          expect(rel).toContain('noopener');
        }
        const catalog = page.locator('section[aria-labelledby="catalog-title"] a');
        for (const href of await catalog.evaluateAll((els) =>
          els.map((e) => e.getAttribute('href') ?? ''),
        )) {
          expect(href).toMatch(/^(https?:|mailto:)/i);
        }

        // Call to action: the install terminal, one tab per project with an install command.
        const installs = raw.filter(hasInstall).length;
        if (hasCta)
          await expect(page.locator('#cta-title')).toContainText('Start with one command.');
        const cta = page.locator('section[aria-labelledby="cta-title"]');
        await expect(cta.locator('[role="tab"]')).toHaveCount(installs > 1 ? installs : 0);
        if (installs > 1) {
          const tabs = cta.locator('[role="tab"]');
          // Arrow keys move from the selected tab to the next one, wrapping around.
          const selected = await tabs.evaluateAll((els) =>
            els.findIndex((e) => e.getAttribute('aria-selected') === 'true'),
          );
          const next = (selected + 1) % installs;
          await tabs.nth(selected).focus();
          await page.keyboard.press('ArrowRight');
          await expect(tabs.nth(next)).toHaveAttribute('aria-selected', 'true');
          await expect(tabs.nth(next)).toBeFocused();
        }

        // Tag ribbon only when some project has tags.
        const tagged = raw.some(
          (p) => Array.isArray(p.tags) && p.tags.some((t) => typeof t === 'string' && t.trim()),
        );
        await expect(page.locator('section[aria-labelledby="ribbon-title"]')).toHaveCount(
          tagged ? 1 : 0,
        );

        // The name in dots: always there (a company always has a name), never wider than the page.
        const dots = page.locator('[data-dot-name] canvas');
        await expect(dots).toHaveCount(1);
        const box = await dots.boundingBox();
        expect(box !== null && box.width <= width && box.height > 20).toBe(true);

        // Coming next: only for projects still in development, at most three cards.
        const upcoming = raw.filter((p) => p.status === 'in_development').length;
        const next = page.locator('section[aria-labelledby="next-title"]');
        await expect(next).toHaveCount(upcoming > 0 ? 1 : 0);
        if (upcoming > 0) await expect(next.locator('li')).toHaveCount(Math.min(3, upcoming));

        // "On this page" (≥ 1280px): exactly the sections that are on the page;
        // out of the way over the hero; the last entry active at the very end.
        if (width >= 1280) {
          const index = page.locator('nav[aria-label="On this page"]');
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
          await expect(index).toBeHidden();
          const labels = await page
            .locator('main [data-index]')
            .evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.index));
          await expect(index.locator('button')).toHaveCount(labels.length);
          await page.evaluate(() =>
            window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
          );
          await expect(index).toBeVisible();
          await expect(index.locator('button').last()).toHaveAttribute('aria-current', 'true');
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
        }

        // Status line on wide screens only; footer closing line.
        await expect(page.getByRole('complementary', { name: 'Page status' })).toBeVisible({
          visible: width >= 1024,
        });
        await expect(page.locator('footer')).toContainText('©');

        // No empty picture boxes even without scrolling: decor shows its preview until it loads.
        const empty = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLImageElement>('main img[alt=""]')]
            .filter((img) => img.getBoundingClientRect().width > 40)
            .filter((img) => !img.complete || img.naturalWidth === 0)
            .filter((img) => {
              const bg = getComputedStyle(img).backgroundImage;
              return !bg.includes('data:image');
            })
            .map((img) => img.currentSrc || img.src || img.dataset.decor || 'no-src'),
        );
        // Lazy images below the fold that have no preview must be small decor (ink, seals, grass).
        for (const src of empty)
          expect(src).toMatch(/ink-|seal-|grass-|shanyrak|stickers\/|\/bg\//);
      });
    });
  }
}
