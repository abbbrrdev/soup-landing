/**
 * The stack's finishing touches: plates pick their project like the cards
 * (mouse only, never a tab stop), "+N" brings hidden projects into view, an
 * install command stays on one line (scrolling inside its terminal, the
 * page never sideways), the phone accordion unfolds smoothly (at once with
 * reduced motion), and in-page anchors glide to their section and focus its
 * heading.
 */
import { expect, type Page, test } from '@playwright/test';

import { baseUrl, DATASETS, readSite, squash } from './datasets';

const SECTION = 'section[aria-labelledby="map-title"]';

function dataset(name: string) {
  const d = DATASETS.find((x) => x.name === name);
  if (!d) throw new Error(`${name} data set missing`);
  return d;
}

const site = dataset('site');
const stress = dataset('stress');
const many = dataset('synthetic40');

async function pageScrollX(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test.describe('plates', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('a click on a plate picks its project; a second click opens it', async ({ page }) => {
    const projects = readSite(site.file).projects;
    await page.goto(`${baseUrl(site)}/`, { waitUntil: 'networkidle' });
    const section = page.locator(SECTION);
    await section.scrollIntoViewIfNeeded();
    const other = await section
      .locator('[role="tab"][aria-selected="false"]')
      .first()
      .getAttribute('id');
    const id = other!.replace('stack-tab-', '');
    const name = projects.find((p) => p.id === id)!.name;
    const plate = section.locator(`[data-plate="${id}"] svg`);

    // Not a tab stop, hidden from assistive tech, a pointer cursor on the drawing.
    expect(
      await plate.evaluate((svg) => ({
        hidden: Boolean(svg.closest('[aria-hidden="true"]')),
        tabbable: Boolean(svg.closest('[tabindex]:not([tabindex="-1"]), a, button')),
        cursor: getComputedStyle(svg.querySelector('polygon')!).cursor,
      })),
    ).toEqual({ hidden: true, tabbable: false, cursor: 'pointer' });

    // Hovering the plate lights up its card.
    const card = section.locator(`#stack-tab-${id}`);
    const before = await card.evaluate((el) => getComputedStyle(el).borderColor);
    await plate.hover();
    await expect
      .poll(() => card.evaluate((el) => getComputedStyle(el).borderColor))
      .not.toBe(before);

    await plate.click();
    await expect(card).toHaveAttribute('aria-selected', 'true');
    await expect(section.locator('#stack-panel h3')).toHaveText(squash(name));
    expect(new URL(page.url()).hash).toBe('');

    await plate.click();
    await expect(page).toHaveURL(new RegExp(`#/projects/${id}$`));
  });

  test('many projects: window plates pick, "+N" shows the hidden ones', async ({ page }) => {
    await page.goto(`${baseUrl(many)}/`, { waitUntil: 'networkidle' });
    const section = page.locator(SECTION);
    await section.scrollIntoViewIfNeeded();
    const slot = section.locator('[data-plate]:not([data-selected])').first();
    const id = (await slot.getAttribute('data-plate'))!;
    await slot.locator('svg').click();
    await expect(section.locator(`#stack-tab-${id}`)).toHaveAttribute('aria-selected', 'true');

    const more = section.locator('[data-more]').last();
    const target = (await more.getAttribute('data-more'))!;
    await more.click();
    await expect(section.locator(`#stack-tab-${target}`)).toBeInViewport();
  });
});

test.describe('install command on one line', () => {
  for (const width of [390, 1440]) {
    test(`panel terminal, very long command (stress, ${width}px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${baseUrl(stress)}/`, { waitUntil: 'networkidle' });
      const section = page.locator(SECTION);
      await section.scrollIntoViewIfNeeded();
      const card = section.locator('#stack-tab-acme-01');
      if ((await card.getAttribute(width >= 768 ? 'aria-selected' : 'aria-expanded')) !== 'true') {
        await card.click();
      }
      const term = section.locator('#stack-panel code');
      await expect(term).toBeVisible();
      const m = await term.evaluate((code) => {
        const s = getComputedStyle(code);
        const r = code.getBoundingClientRect();
        const button = code.parentElement!.querySelector('button')!.getBoundingClientRect();
        return {
          whiteSpace: s.whiteSpace,
          lines: Math.round(r.height / parseFloat(s.lineHeight || '20')),
          scrolls: code.scrollWidth > code.clientWidth,
          fade: code.getAttribute('data-fade'),
          clearOfCopy: r.right <= button.left + 0.5,
        };
      });
      expect(m.whiteSpace).toBe('pre');
      expect(m.lines).toBeLessThanOrEqual(1);
      expect(m.scrolls).toBe(true);
      expect(m.fade).toBe('end');
      expect(m.clearOfCopy).toBe(true);
      expect(await pageScrollX(page)).toBeLessThanOrEqual(0);
    });
  }

  test('project page and the install tabs: one line, no page scroll (stress, 390px)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${baseUrl(stress)}/#/projects/acme-01`, { waitUntil: 'networkidle' });
    const code = page.locator('#install-title ~ * code').first();
    await expect(code).toBeVisible();
    expect(await code.evaluate((el) => getComputedStyle(el).whiteSpace)).toBe('pre');
    expect(await code.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    expect(await pageScrollX(page)).toBeLessThanOrEqual(0);

    await page.goto(`${baseUrl(stress)}/`, { waitUntil: 'networkidle' });
    for (const line of await page.locator('[role="tabpanel"] pre code').all()) {
      expect(await line.evaluate((el) => getComputedStyle(el).whiteSpace)).toBe('pre');
    }
    expect(await pageScrollX(page)).toBeLessThanOrEqual(0);
  });
});

test.describe('phone accordion', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  const foldHeight = (page: Page, id: string) =>
    page
      .locator(`${SECTION} li:has(> #stack-tab-${id}) > div`)
      .evaluate((el) => el.getBoundingClientRect().height);

  test('unfolds smoothly, the old one folds, the picked card ends in view', async ({ page }) => {
    await page.goto(`${baseUrl(site)}/`, { waitUntil: 'networkidle' });
    const section = page.locator(SECTION);
    await section.scrollIntoViewIfNeeded();
    const open = section.locator('button[aria-expanded="true"]');
    const oldId = (await open.getAttribute('id'))!.replace('stack-tab-', '');
    const next = section.locator('button[aria-expanded="false"]').last();
    const id = (await next.getAttribute('id'))!.replace('stack-tab-', '');

    await next.click();
    await page.waitForTimeout(90);
    const mid = await foldHeight(page, id);
    const oldMid = await foldHeight(page, oldId);
    await page.waitForTimeout(700);
    const end = await foldHeight(page, id);
    expect(end).toBeGreaterThan(100);
    expect(mid, 'part-way open').toBeGreaterThan(0);
    expect(mid, 'part-way open').toBeLessThan(end - 10);
    expect(oldMid, 'the old one is folding, not gone at once').toBeGreaterThan(0);
    expect(await foldHeight(page, oldId)).toBe(0);
    await expect(next).toBeInViewport();
    await expect(section.locator('#stack-panel')).toBeVisible();
  });

  test('reduced motion: opens at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${baseUrl(site)}/`, { waitUntil: 'networkidle' });
    const section = page.locator(SECTION);
    await section.scrollIntoViewIfNeeded();
    const next = section.locator('button[aria-expanded="false"]').last();
    const id = (await next.getAttribute('id'))!.replace('stack-tab-', '');
    await next.click();
    await page.waitForTimeout(30);
    expect(await foldHeight(page, id)).toBeGreaterThan(100);
  });
});

test.describe('anchors', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('"See every project" glides to the projects and focuses their heading', async ({ page }) => {
    await page.goto(`${baseUrl(site)}/`, { waitUntil: 'networkidle' });
    expect(
      await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior),
    ).toBe('smooth');
    await page.getByRole('link', { name: /See every project/ }).click();
    // Smooth: not there at once, then there.
    await page.waitForTimeout(50);
    const early = await page.evaluate(() => window.scrollY);
    await expect(page.locator('#projects-title')).toBeInViewport();
    await expect(page.locator('#projects-title')).toBeFocused();
    const y = await page.evaluate(() => window.scrollY);
    expect(early).toBeLessThan(y);
    // Below the sticky nav.
    const top = await page.locator('#projects').evaluate((el) => el.getBoundingClientRect().top);
    const nav = await page
      .locator('header')
      .first()
      .evaluate((el) => el.getBoundingClientRect().bottom);
    expect(top).toBeGreaterThanOrEqual(nav - 1);
  });

  test('opening a project lands on its top at once', async ({ page }) => {
    await page.goto(`${baseUrl(site)}/`, { waitUntil: 'networkidle' });
    await page.evaluate(() => window.scrollTo({ top: 1600, behavior: 'instant' }));
    await page.evaluate(() => {
      window.location.hash = '#/projects/soup-cli';
    });
    await expect(page.locator('h1#page-title')).toContainText('Soup CLI');
    await page.waitForTimeout(30);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});
