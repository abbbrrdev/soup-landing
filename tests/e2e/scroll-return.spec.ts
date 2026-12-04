/**
 * Coming back to the home page puts the visitor where they left it: Back
 * (history traversal) and "← All projects" restore the scroll position
 * (±40px) and move focus to the link or card they left from, for keyboard
 * and screen-reader users. A plain link (Read more, Next / Previous) still
 * opens the project page at its top.
 */
import { expect, type Page, test } from '@playwright/test';

import { baseUrl, DATASETS, readSite } from './datasets';
import { scrollInput } from './scroll';

const site = DATASETS[0]!;
const projects = readSite(site.file).projects;
const TOLERANCE = 40;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {
      // see lib/intro
    }
  });
});

const readMore = (id: string) => `a[href="#/projects/${encodeURIComponent(id)}"]`;

async function openHome(page: Page) {
  await page.goto(`${baseUrl(site)}/`);
  await expect(page.locator('#projects')).toBeAttached();
  // A real input first: the lazy sections arrive and the reveal starts, as for a visitor.
  await scrollInput(page, 400);
  await page.waitForTimeout(300);
}

/** Scrolls so `selector` sits a little below the top, then lets the page settle. */
async function scrollTo(page: Page, selector: string): Promise<number> {
  const target = page.locator(selector).first();
  await target.waitFor({ state: 'attached' });
  await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: Math.max(0, top - window.innerHeight * 0.3), behavior: 'instant' });
  }, selector);
  await scrollInput(page, 1);
  await page.waitForTimeout(400);
  return page.evaluate(() => window.scrollY);
}

async function expectOnProject(page: Page, name: string) {
  await expect(page.locator('#page-title')).toContainText(name);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(5);
}

async function expectBackAt(page: Page, y: number, container: string) {
  await expect(page.locator(container).first()).toBeAttached();
  await expect
    .poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - y), {
      timeout: 5000,
    })
    .toBeLessThanOrEqual(TOLERANCE);
  await expect(page.locator(container).first()).toBeInViewport();
  await expect
    .poll(() =>
      page.evaluate((sel) => {
        const box = document.querySelector(sel);
        return Boolean(box && document.activeElement && box.contains(document.activeElement));
      }, container),
    )
    .toBe(true);
  // What is on screen on return is shown as it is, not assembled again.
  const assembling = await page.evaluate(
    () =>
      Array.from(document.querySelectorAll('.rv-wait, .rv-run, .rv-cover'))
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.bottom > 0 && r.top < window.innerHeight).length,
  );
  expect(assembling).toBe(0);
}

const card = projects[Math.min(3, projects.length - 1)]!;
const cardBox = `#p-${card.id}`;

test('Back from a catalog card returns to the card, with focus on it', async ({ page }) => {
  await openHome(page);
  const y = await scrollTo(page, `${cardBox} ${readMore(card.id)}`);
  await page.locator(`${cardBox} ${readMore(card.id)}`).click();
  await expectOnProject(page, card.name);

  await page.goBack();
  await expectBackAt(page, y, cardBox);
});

test('Back from a chapter returns to the chapter', async ({ page }) => {
  const chapter = projects[1]!;
  const box = `article[aria-labelledby="chapter-p-${chapter.id}"]`;
  await openHome(page);
  const y = await scrollTo(page, `${box} ${readMore(chapter.id)}`);
  await page.locator(`${box} ${readMore(chapter.id)}`).click();
  await expectOnProject(page, chapter.name);

  await page.goBack();
  await expectBackAt(page, y, box);
});

test('"All projects" returns to the card the visitor came from', async ({ page }) => {
  await openHome(page);
  const y = await scrollTo(page, `${cardBox} ${readMore(card.id)}`);
  await page.locator(`${cardBox} ${readMore(card.id)}`).click();
  await expectOnProject(page, card.name);

  await page.getByRole('link', { name: 'All projects' }).click();
  await expectBackAt(page, y, cardBox);
});

test('Two Next / Previous steps, then Back three times, returns to the card', async ({ page }) => {
  await openHome(page);
  const y = await scrollTo(page, `${cardBox} ${readMore(card.id)}`);
  await page.locator(`${cardBox} ${readMore(card.id)}`).click();
  await expectOnProject(page, card.name);

  const neighbours = page.getByRole('navigation', { name: 'More projects' }).locator('a');
  for (let i = 0; i < 2; i += 1) {
    const link = neighbours.last();
    await link.scrollIntoViewIfNeeded();
    const href = (await link.getAttribute('href')) ?? '';
    const id = decodeURIComponent(href.replace('#/projects/', ''));
    await link.click();
    await expectOnProject(page, projects.find((p) => p.id === id)?.name ?? '');
  }

  await page.goBack();
  await page.goBack();
  await page.goBack();
  await expectBackAt(page, y, cardBox);
});

test('"All projects" after Next goes to that project\'s card', async ({ page }) => {
  await openHome(page);
  await scrollTo(page, `${cardBox} ${readMore(card.id)}`);
  await page.locator(`${cardBox} ${readMore(card.id)}`).click();
  await expectOnProject(page, card.name);

  const next = page.getByRole('navigation', { name: 'More projects' }).locator('a').last();
  const href = (await next.getAttribute('href')) ?? '';
  const id = decodeURIComponent(href.replace('#/projects/', ''));
  await next.click();
  await expect(page).toHaveURL(new RegExp(`#/projects/`));

  await page.getByRole('link', { name: 'All projects' }).click();
  const box = `#p-${id}`;
  await expect(page.locator(box)).toBeInViewport();
  await expect
    .poll(() =>
      page.evaluate((sel) => {
        const el = document.querySelector(sel);
        return Boolean(el && document.activeElement && el.contains(document.activeElement));
      }, box),
    )
    .toBe(true);
});
