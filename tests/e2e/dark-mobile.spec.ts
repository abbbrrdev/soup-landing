/**
 * Phones, both themes, the system preference on the other side:
 *
 * 1. The hero's pixel dissolve and what is below it are drawn in the chosen
 *    theme only. Scrolling through the hero's bottom, the band and 300px under
 *    it never show the other theme's page colour — whether the theme came from
 *    the toggle (with the View Transition circle, or with the colour
 *    cross-fade where there is none) or from a stored choice before load.
 *
 * 2. The nav never shows the hero's text through it: touch-scrolling through
 *    the hero in 40px steps, wherever a visible text of the page lies under the
 *    company name or the section links, the bar is drawn over it with an
 *    opaque backdrop (elementsFromPoint at the corners of the name and
 *    the links: the first painted thing is the bar's backdrop).
 */
import { expect, type Page, test } from '@playwright/test';

import { baseUrl, DATASETS } from './datasets';
import { scrollInput } from './scroll';

const dataset = DATASETS[0]!;

/** --color-bg of each theme, with the paper grain around it (tokens.css, global.css). */
const PAGE = {
  light: [
    [247, 244, 238],
    [243, 238, 227],
    [245, 242, 236],
  ],
  dark: [[23, 21, 15]],
} as const;

type Theme = 'light' | 'dark';

interface Mode {
  name: string;
  system: Theme;
  theme: Theme;
  how: 'stored' | 'button' | 'button-fade';
}

const MODES: Mode[] = [
  { name: 'light system, dark by the button', system: 'light', theme: 'dark', how: 'button' },
  {
    name: 'light system, dark by the button (cross-fade)',
    system: 'light',
    theme: 'dark',
    how: 'button-fade',
  },
  { name: 'light system, dark stored before load', system: 'light', theme: 'dark', how: 'stored' },
  { name: 'dark system, light by the button', system: 'dark', theme: 'light', how: 'button' },
  {
    name: 'dark system, light by the button (cross-fade)',
    system: 'dark',
    theme: 'light',
    how: 'button-fade',
  },
  { name: 'dark system, light stored before load', system: 'dark', theme: 'light', how: 'stored' },
];

async function open(page: Page, mode: Pick<Mode, 'theme' | 'how'>): Promise<void> {
  await page.addInitScript(
    ({ theme, how }) => {
      try {
        sessionStorage.setItem('intro-seen', '1');
        if (how === 'stored') localStorage.setItem('theme', theme);
      } catch {
        // no storage: the theme checks below fail on their own
      }
      // No View Transitions: the toggle falls back to the colour cross-fade.
      if (how === 'button-fade') {
        Object.defineProperty(Document.prototype, 'startViewTransition', { value: undefined });
      }
    },
    { theme: mode.theme, how: mode.how },
  );
  await page.goto(`${baseUrl(dataset)}/`, { waitUntil: 'networkidle' });
  await page.locator('h1').waitFor();
  if (mode.how !== 'stored') {
    await page.getByRole('button', { name: `Switch to ${mode.theme} theme` }).click();
    // The circle (700ms) or the fade (350ms), and the redraws after it.
    await page.waitForTimeout(1200);
  }
  await expect(page.locator('html')).toHaveAttribute('data-theme', mode.theme);
}

/** Pixels of `colors` (±6) in a screenshot's side gutters, inside the rows [top, bottom). */
async function countColors(
  page: Page,
  png: Buffer,
  top: number,
  bottom: number,
  colors: readonly (readonly number[])[],
): Promise<{ count: number; first: { x: number; y: number; rgb: number[] }[] }> {
  return page.evaluate(
    async ({ src, top, bottom, colors }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(image, 0, 0);
      const scale = image.width / window.innerWidth;
      const y0 = Math.max(0, Math.floor(top * scale));
      const y1 = Math.min(image.height, Math.ceil(bottom * scale));
      const result = { count: 0, first: [] as { x: number; y: number; rgb: number[] }[] };
      if (y1 <= y0) return result;
      // Only the side gutters (first and last 12 CSS px): page background and
      // scene edges, never text (the dark ink is one of the light paper's shades).
      const gutter = Math.floor(12 * scale);
      for (const x0 of [0, image.width - gutter]) {
        const data = ctx.getImageData(x0, y0, gutter, y1 - y0).data;
        for (let i = 0; i < data.length; i += 4) {
          const rgb = [data[i]!, data[i + 1]!, data[i + 2]!];
          const hit = colors.some(
            (c) =>
              Math.abs(rgb[0]! - c[0]!) <= 6 &&
              Math.abs(rgb[1]! - c[1]!) <= 6 &&
              Math.abs(rgb[2]! - c[2]!) <= 6,
          );
          if (!hit) continue;
          result.count += 1;
          if (result.first.length < 5) {
            const p = i / 4;
            result.first.push({ x: x0 + (p % gutter), y: y0 + Math.floor(p / gutter), rgb });
          }
        }
      }
      return result;
    },
    { src: `data:image/png;base64,${png.toString('base64')}`, top, bottom, colors },
  );
}

test.describe('hero dissolve in the chosen theme', () => {
  for (const mode of MODES) {
    test.describe(mode.name, () => {
      test.use({ colorScheme: mode.system });

      test('the band and 300px below it have no colour of the other theme', async ({ page }) => {
        await open(page, mode);
        const other = PAGE[mode.theme === 'dark' ? 'light' : 'dark'];
        const heroHeight = await page
          .locator('section[aria-labelledby="page-title"]')
          .evaluate((el) => el.getBoundingClientRect().height);
        const vh = await page.evaluate(() => window.innerHeight);
        const problems: string[] = [];

        // From the hero whole to its bottom near the top of the screen.
        const steps = 8;
        let scrolled = 0;
        for (let i = 1; i <= steps; i += 1) {
          const target = Math.round(((heroHeight - vh * 0.2) * i) / steps);
          await scrollInput(page, target - scrolled);
          scrolled = target;
          await page.waitForTimeout(150);
          // The band: the cells drawn on the edge's canvas (read back, so the
          // picture seen between them does not count).
          const cells = await page.evaluate((colors) => {
            const hero = document.querySelector('section[aria-labelledby="page-title"]')!;
            const canvas = hero.querySelector<HTMLCanvasElement>(
              ':scope > div[style*="color"] > canvas',
            )!;
            const ctx = canvas.getContext('2d')!;
            const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            let painted = 0;
            let wrong = 0;
            let sample: number[] | null = null;
            for (let i = 0; i < data.length; i += 4) {
              if (data[i + 3]! < 250) continue;
              painted += 1;
              const rgb = [data[i]!, data[i + 1]!, data[i + 2]!];
              if (
                colors.some(
                  (c) =>
                    Math.abs(rgb[0]! - c[0]!) <= 8 &&
                    Math.abs(rgb[1]! - c[1]!) <= 8 &&
                    Math.abs(rgb[2]! - c[2]!) <= 8,
                )
              ) {
                wrong += 1;
                sample ??= rgb;
              }
            }
            return { painted, wrong, sample, bottom: hero.getBoundingClientRect().bottom };
          }, other);
          if (cells.wrong > 0) {
            problems.push(
              `scrollY≈${scrolled}: ${cells.wrong}/${cells.painted} cells of the band in the other theme, e.g. ${JSON.stringify(cells.sample)}`,
            );
          }
          // 300px below the hero: the page itself.
          const top = Math.max(0, cells.bottom);
          const bottom = Math.min(vh, cells.bottom + 300);
          if (bottom > top) {
            const found = await countColors(page, await page.screenshot(), top, bottom, other);
            if (found.count > 0) {
              problems.push(
                `scrollY≈${scrolled}: ${found.count} px of the other theme below the hero, e.g. ${JSON.stringify(found.first)}`,
              );
            }
          }
        }
        expect(problems).toEqual([]);
      });
    });
  }
});

/** One step of the hero scroll: text under the name/links that the bar does not cover. */
async function uncoveredUnderNav(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bar = document.querySelector('header')!;
    // Tucked away while scrolling down: nothing of it is on screen.
    if (getComputedStyle(bar).visibility === 'hidden' || bar.getBoundingClientRect().bottom <= 0) {
      return [];
    }
    const brand = bar.querySelector('a')!;
    const links = bar.querySelector('nav')!;
    const boxes = [brand.getBoundingClientRect(), links.getBoundingClientRect()];

    const alphaOf = (color: string): number => {
      if (!color || color === 'transparent') return 0;
      const m = /rgba?\(([^)]+)\)|color\(srgb ([^)]+)\)/.exec(color);
      if (!m) return 1;
      const parts = (m[1] ?? m[2]!).split(/[\s,/]+/).filter(Boolean);
      return parts.length >= 4 ? parseFloat(parts[3]!) : 1;
    };
    const opacityOf = (el: Element | null): number => {
      let o = 1;
      for (let e = el; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.visibility === 'hidden' || s.display === 'none') return 0;
        o *= parseFloat(s.opacity);
      }
      return o;
    };
    const barBackdrop = alphaOf(getComputedStyle(bar).backgroundColor);

    // Visible text of the page (outside the bar) under the name or the links.
    const under: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || bar.contains(el) || !n.textContent?.trim()) continue;
      if (opacityOf(el) <= 0.1) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) {
        if (r.width < 1 || r.height < 1) continue;
        const hit = boxes.some(
          (b) => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top,
        );
        if (hit) {
          under.push(`"${n.textContent.trim().slice(0, 24)}" @${Math.round(r.top)}`);
          break;
        }
      }
    }
    if (under.length === 0) return [];

    // Something is under the name/links: the bar's backdrop must be painted
    // over it (opaque) at every corner of them.
    const problems: string[] = [];
    if (barBackdrop < 0.99) {
      problems.push(`bar backdrop alpha ${barBackdrop} over ${under.join(', ')}`);
    }
    for (const b of boxes) {
      for (const [x, y] of [
        [b.left + 1, b.top + 1],
        [b.right - 1, b.top + 1],
        [b.left + 1, b.bottom - 1],
        [b.right - 1, b.bottom - 1],
      ]) {
        const stack = document.elementsFromPoint(x!, y!);
        const firstOutside = stack.find((e) => !bar.contains(e) && e !== bar);
        const barIndex = stack.indexOf(bar);
        const outsideIndex = firstOutside ? stack.indexOf(firstOutside) : Infinity;
        if (barIndex < 0 || barIndex > outsideIndex) {
          problems.push(`(${Math.round(x!)},${Math.round(y!)}): bar not on top of the content`);
        }
      }
    }
    return problems;
  });
}

test.describe('nav over the hero', () => {
  for (const width of [360, 390]) {
    for (const theme of ['light', 'dark'] as const) {
      test(`@${width} ${theme}: no hero text shows under the name or the links`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 });
        await open(page, { theme, how: 'stored' });
        const heroHeight = await page
          .locator('section[aria-labelledby="page-title"]')
          .evaluate((el) => el.getBoundingClientRect().height);
        const problems: string[] = [];
        for (let y = 40; y <= heroHeight; y += 40) {
          await scrollInput(page, 40);
          // The bar's backdrop fades in over 200ms.
          await page.waitForTimeout(260);
          const found = await uncoveredUnderNav(page);
          const at = await page.evaluate(() => Math.round(window.scrollY));
          for (const p of found) problems.push(`scrollY=${at}: ${p}`);
        }
        expect(problems).toEqual([]);
      });
    }
  }

  // The day sky lightens downwards: the flat scrim's lower edge dissolves into
  // it over 24–32px instead of ending in a line. The night sky needs no tail.
  for (const theme of ['light', 'dark'] as const) {
    test(`${theme}: the scrim's lower edge ${theme === 'light' ? 'dissolves into the sky' : 'has no tail'}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 800 });
      await open(page, { theme, how: 'stored' });
      await scrollInput(page, 120);
      await page.waitForTimeout(300);
      // Scrolling up brings the bar back if it tucked away.
      await scrollInput(page, -20);
      await page.waitForTimeout(400);
      const tail = await page.evaluate(() => {
        const bar = document.querySelector('header')!;
        const after = getComputedStyle(bar, '::after');
        return {
          scrim: bar.hasAttribute('data-scrim'),
          opacity: parseFloat(after.opacity),
          height: parseFloat(after.height),
          image: after.backgroundImage,
          border: getComputedStyle(bar).borderBottomColor,
        };
      });
      expect(tail.scrim).toBe(true);
      if (theme === 'light') {
        expect(tail.opacity).toBe(1);
        expect(tail.height).toBeGreaterThanOrEqual(24);
        expect(tail.height).toBeLessThanOrEqual(32);
        expect(tail.image).toMatch(/linear-gradient/);
        expect(tail.image).toMatch(/(transparent|rgba\(0, 0, 0, 0\))\)$/);
        expect(tail.border).toMatch(/transparent|rgba\(0, 0, 0, 0\)/);
      } else {
        expect(tail.opacity).toBe(0);
      }
    });
  }
});
