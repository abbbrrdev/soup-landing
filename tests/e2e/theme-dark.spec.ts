/**
 * Dark theme, top to bottom: no pixel of the light theme's page colour and no
 * flat (grainless) band of the page colour where a pixel edge ends — the two
 * seams the dark theme used to show. Sampled from screenshots along both side
 * gutters, where only page backgrounds and scene edges are drawn.
 *
 * Both ways of being dark: the system preference, and a stored choice on a
 * light system (the theme must apply before the first paint).
 */
import { expect, test, type Page } from '@playwright/test';
import { DATASETS, baseUrl, readSite } from './datasets';

const dataset = DATASETS[0]!;
const site = readSite(dataset.file);
const firstId = site.projects[0]!.id;

/** Light theme page colours (tokens.css: --color-bg, the paper and its grain). */
const LIGHT = [
  [247, 244, 238],
  [243, 238, 227],
  [245, 242, 236],
];
/** Dark theme page colour without grain (--color-bg). */
const FLAT_DARK = [23, 21, 15];

interface GutterReport {
  lightPixels: { x: number; y: number; rgb: number[] }[];
  longestFlatRun: { x: number; y: number; length: number };
}

/** Decodes the screenshot in the page and walks both gutters. */
async function scanGutters(page: Page, png: Buffer): Promise<GutterReport> {
  return page.evaluate(
    async ({ src, light, flat }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(image, 0, 0);
      const near = (rgb: number[], target: number[], tol: number) =>
        Math.abs(rgb[0]! - target[0]!) <= tol &&
        Math.abs(rgb[1]! - target[1]!) <= tol &&
        Math.abs(rgb[2]! - target[2]!) <= tol;
      const report = {
        lightPixels: [] as { x: number; y: number; rgb: number[] }[],
        longestFlatRun: { x: 0, y: 0, length: 0 },
      };
      for (const x of [2, image.width - 3]) {
        const column = ctx.getImageData(x, 0, 1, image.height).data;
        let run = 0;
        for (let y = 0; y < image.height; y += 1) {
          const rgb = [column[y * 4]!, column[y * 4 + 1]!, column[y * 4 + 2]!];
          if (light.some((c) => near(rgb, c, 8)) && report.lightPixels.length < 5) {
            report.lightPixels.push({ x, y, rgb });
          }
          run = near(rgb, flat, 0) ? run + 1 : 0;
          if (run > report.longestFlatRun.length) {
            report.longestFlatRun = { x, y: y - run + 1, length: run };
          }
        }
      }
      return report;
    },
    { src: `data:image/png;base64,${png.toString('base64')}`, light: LIGHT, flat: FLAT_DARK },
  );
}

const MODES = [
  { name: 'system dark', colorScheme: 'dark' as const, stored: null },
  { name: 'stored dark on a light system', colorScheme: 'light' as const, stored: 'dark' },
];

for (const mode of MODES) {
  for (const width of [360, 1440]) {
    test.describe(`${mode.name} @${width}`, () => {
      test.use({
        viewport: { width, height: width === 360 ? 800 : 900 },
        colorScheme: mode.colorScheme,
      });

      test.beforeEach(async ({ page }) => {
        if (mode.stored) {
          await page.addInitScript((theme) => {
            try {
              localStorage.setItem('theme', theme);
            } catch {
              // no storage: the test below would fail on the light page anyway
            }
          }, mode.stored);
        }
      });

      for (const path of ['/', `/#/projects/${firstId}`]) {
        test(`no light seam, no flat band: ${path}`, async ({ page }) => {
          await page.goto(`${baseUrl(dataset)}${path}`, { waitUntil: 'networkidle' });
          await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
          // The pixel edges draw their grain once it has loaded.
          await page.waitForTimeout(400);

          for (const fullPage of [false, true]) {
            const report = await scanGutters(page, await page.screenshot({ fullPage }));
            expect(report.lightPixels, `light-theme pixels (fullPage=${fullPage})`).toEqual([]);
            expect(
              report.longestFlatRun.length,
              `flat page colour without grain at ${JSON.stringify(report.longestFlatRun)} (fullPage=${fullPage})`,
            ).toBeLessThan(8);
          }
        });
      }

      test('the theme is on without the app bundle (no light first frame)', async ({ page }) => {
        // Only the inline boot script in index.html may run.
        await page.route(/\/assets\/.*\.js$/, (route) => route.abort());
        await page.goto(`${baseUrl(dataset)}/`, { waitUntil: 'load' });
        const html = page.locator('html');
        await expect(html).toHaveCSS('color-scheme', 'dark');
        await expect(html).toHaveCSS('background-color', `rgb(${FLAT_DARK.join(', ')})`);
      });
    });
  }
}
