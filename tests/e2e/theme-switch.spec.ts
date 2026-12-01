/**
 * The theme button switches everything at once, every time: the hero scene
 * (picture variant and sky colour), the project header sky — four times in a
 * row, by mouse (with hover first) and by keyboard. And the hero cards never
 * show two texts in one place while they step.
 */
import { expect, type Page, test } from '@playwright/test';

import { baseUrl, DATASETS, readSite } from './datasets';

const site = DATASETS[0]!;
const stress = DATASETS[1]!;
const firstId = readSite(site.file).projects[0]!.id;

test.use({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });

test.beforeEach(async ({ page }) => {
  // No opening animation: these checks are about the switch.
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {
      // see lib/intro
    }
  });
});

const toggle = (page: Page) => page.locator('button[aria-label^="Switch to"]');

/** Mean luminance of a small patch of sky, from a real screenshot. */
async function skyLuminance(page: Page, x: number, y: number): Promise<number> {
  const png = await page.screenshot({ clip: { x, y, width: 24, height: 24 } });
  return page.evaluate(
    async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(image, 0, 0);
      const data = ctx.getImageData(0, 0, image.width, image.height).data;
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) {
        sum += 0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!;
      }
      return sum / (data.length / 4);
    },
    `data:image/png;base64,${png.toString('base64')}`,
  );
}

/** The hero scene shows the current theme's picture, alone. */
async function expectHeroScene(page: Page, dark: boolean) {
  const theme = dark ? 'night' : 'day';
  const layers = page.locator('[data-theme-scene]');
  await expect(layers).toHaveCount(1);
  await expect(layers).toHaveAttribute('data-theme-scene', theme);
  const src = await layers
    .locator('picture img')
    .evaluateAll((imgs) =>
      imgs
        .map((i) => (i as HTMLImageElement).currentSrc)
        .filter((s) => s && !s.startsWith('data:')),
    );
  expect(src.length).toBeGreaterThan(0);
  for (const s of src) expect(s).toContain(`/${theme}-`);
}

async function expectSky(page: Page, dark: boolean, x: number, y: number) {
  const lum = await skyLuminance(page, x, y);
  if (dark) expect(lum, 'night sky').toBeLessThan(70);
  else expect(lum, 'day sky').toBeGreaterThan(130);
}

async function switchAndSettle(page: Page, how: 'mouse' | 'keyboard') {
  const button = toggle(page);
  if (how === 'mouse') {
    await button.hover();
    await page.waitForTimeout(150);
    await button.click();
  } else {
    await button.focus();
    await page.keyboard.press('Enter');
  }
  // The pixel circle (420ms) and the old layer's removal (450ms).
  await page.waitForTimeout(700);
}

for (const how of ['mouse', 'keyboard'] as const) {
  test(`home: four switches in a row (${how}), the hero follows every time`, async ({ page }) => {
    await page.goto(`${baseUrl(site)}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    let dark = false;
    await expectHeroScene(page, dark);
    await expectSky(page, dark, 860, 110);
    for (let i = 0; i < 4; i += 1) {
      await switchAndSettle(page, how);
      dark = !dark;
      await expect(page.locator('html')).toHaveAttribute('data-theme', dark ? 'dark' : 'light');
      await expectHeroScene(page, dark);
      await expectSky(page, dark, 860, 110);
    }
  });
}

test('project page: four switches in a row, the header sky follows', async ({ page }) => {
  await page.goto(`${baseUrl(site)}/#/projects/${firstId}`, { waitUntil: 'networkidle' });
  let dark = false;
  await expectSky(page, dark, 860, 110);
  for (let i = 0; i < 4; i += 1) {
    await switchAndSettle(page, i % 2 ? 'keyboard' : 'mouse');
    dark = !dark;
    await expect(page.locator('html')).toHaveAttribute('data-theme', dark ? 'dark' : 'light');
    await expectSky(page, dark, 860, 110);
  }
});

test('hero cards: while they step, never two texts in one place', async ({ page }) => {
  await page.goto(`${baseUrl(stress)}/`, { waitUntil: 'networkidle' });
  const overlaps = await page.evaluate(async () => {
    const visible = (el: Element) => {
      let opacity = 1;
      for (let e: Element | null = el; e; e = e.parentElement) {
        opacity *= Number(getComputedStyle(e).opacity);
      }
      return opacity > 0.05;
    };
    const found: string[] = [];
    // Two steps (2.5s each), sampled every 40ms.
    for (let t = 0; t < 5600; t += 40) {
      const cards = [
        ...document.querySelectorAll('ul[aria-label="Projects at a glance"] li a'),
      ].filter((c) => c.getBoundingClientRect().width > 0 && visible(c));
      const boxes = cards.map((c) => c.getBoundingClientRect());
      // Two texts in one place = two visible cards whose centres meet. (Their
      // boxes touch even at rest: perspective widens them past the 8px gap.)
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          const a = boxes[i]!;
          const b = boxes[j]!;
          const apart = Math.abs(a.top + a.height / 2 - (b.top + b.height / 2));
          if (apart < 0.6 * Math.min(a.height, b.height)) {
            found.push(`${t}ms: ${cards[i]!.textContent} / ${cards[j]!.textContent}`);
          }
        }
      }
      await new Promise((r) => setTimeout(r, 40));
    }
    return found;
  });
  expect(overlaps).toEqual([]);
});
