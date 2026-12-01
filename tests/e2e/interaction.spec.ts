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

  test('a hero card link to a filtered-out card clears the filters and lands on it', async ({
    page,
  }) => {
    // Reduced motion: the hero cards stand still (no cycling), so the first three are fixed.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${baseUrl(real)}/`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /^In development/ }).click();
    await expect(page.locator('#p-soup-cli')).toHaveCount(0);
    // The visible one: phones have their own chips (hidden here) with the same links.
    await page.locator('a[href="#p-soup-cli"]:visible').first().click();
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
    await page.locator('a[href="#/projects/soup-cli"]').first().focus();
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

test.describe('blocks assembling from particles', () => {
  test('nothing masked without user input; a card below the fold is hidden after a wheel and assembles in view', async ({
    page,
  }) => {
    const maskOf = (el: Element) => {
      const style = getComputedStyle(el);
      return style.maskImage || style.getPropertyValue('-webkit-mask-image') || 'none';
    };
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${baseUrl(synthetic)}/`, { waitUntil: 'networkidle' });
    // The opening animation (≤ 1.2s) assembles the hero text once; let it end.
    await expect(page.locator('[data-intro]')).toHaveCount(0, { timeout: 1500 });
    await expect(page.locator('#page-title')).not.toHaveClass(/rv-/);
    const cards = page.locator('#projects article');
    const last = cards.last();

    // Nothing is masked by default: full-page screenshots and checks see everything.
    const masks = await cards.evaluateAll((els) =>
      els.map((el) => getComputedStyle(el).maskImage || 'none'),
    );
    expect(masks.every((m) => m === 'none')).toBe(true);

    // The first real scroll arms the effect for cards still below the viewport.
    await page.mouse.move(700, 450);
    await page.mouse.wheel(0, 200);
    await expect.poll(() => last.evaluate((el) => el.className)).toContain('rv-wait');
    await expect.poll(() => last.evaluate(maskOf)).toContain('gradient');
    // Blocks already on screen when it switched on are never touched.
    await expect(page.locator('#page-title')).not.toHaveClass(/rv-/);

    // Scroll to it with the wheel: once it is fully in view the mask is gone.
    for (let i = 0; i < 80; i += 1) {
      const box = await last.boundingBox();
      if (box && box.y > 60 && box.y + box.height < 860) break;
      await page.mouse.wheel(0, 400);
      await page.waitForTimeout(60);
    }
    await expect.poll(() => last.evaluate(maskOf)).toBe('none');
  });

  test('a stretched full-page viewport switches every effect off', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${baseUrl(synthetic)}/`, { waitUntil: 'networkidle' });
    await page.setViewportSize({ width: 1440, height: 6000 });
    await expect(page.locator('html')).toHaveClass(/fx-off/);
    await page.mouse.move(700, 450);
    await page.mouse.wheel(0, 200);
    await page.waitForTimeout(300);
    await expect(page.locator('.rv-wait, .rv-run')).toHaveCount(0);
  });
});
