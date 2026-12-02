/**
 * The first screen never moves by itself: once rendered, the hero, its
 * headline, its buttons and the first section below keep their place and
 * height, and the page does not scroll — for the first 4 seconds with no
 * input (the opening animation, late fonts, lazy sections, the hero picture
 * arriving), and when the viewport's height changes by ±80px (Safari's
 * address bar showing and hiding). Transforms and opacity may animate; boxes
 * may not move. Fonts are delayed by 1.2s, as on a slow phone connection.
 */
import { expect, type Page, test } from '@playwright/test';

import { baseUrl, DATASETS } from './datasets';

const site = DATASETS[0]!;

const WATCHED = {
  hero: 'section[aria-labelledby="page-title"]',
  title: '#page-title',
  summary: 'ul[aria-label="Projects by status"]',
  buttons: 'section[aria-labelledby="page-title"] [data-intro-text] a',
  next: '#main > :nth-child(2)',
};

interface Sample {
  t: number;
  scroll: number;
  boxes: Record<string, { top: number; height: number } | null>;
}

async function record(page: Page, ms: number): Promise<Sample[]> {
  return page.evaluate(
    async ({ watched, ms }) => {
      const out: Sample[] = [];
      const t0 = performance.now();
      while (performance.now() - t0 < ms) {
        const boxes: Sample['boxes'] = {};
        for (const [name, selector] of Object.entries(watched)) {
          const el = document.querySelector(selector);
          if (!el) {
            boxes[name] = null;
            continue;
          }
          // Layout boxes, transforms aside: offsetTop chains are not affected by them.
          let top = 0;
          for (let e = el as HTMLElement | null; e; e = e.offsetParent as HTMLElement | null) {
            top += e.offsetTop;
          }
          boxes[name] = {
            top: top - document.documentElement.scrollTop,
            height: (el as HTMLElement).offsetHeight,
          };
        }
        out.push({
          t: Math.round(performance.now() - t0),
          scroll: document.documentElement.scrollTop,
          boxes,
        });
        await new Promise((r) => setTimeout(r, 100));
      }
      return out;
    },
    { watched: WATCHED, ms },
  );
}

/** Every move of a watched box or of the scroll position after the first sample that has it. */
function moves(samples: Sample[]): string[] {
  const found: string[] = [];
  const first: Record<string, { top: number; height: number }> = {};
  const scroll0 = samples[0]!.scroll;
  for (const s of samples) {
    if (Math.abs(s.scroll - scroll0) > 1) found.push(`${s.t}ms: scrolled ${scroll0} → ${s.scroll}`);
    for (const [name, box] of Object.entries(s.boxes)) {
      if (!box) continue;
      const f = (first[name] ??= box);
      // The section after the hero is a placeholder until its chunk arrives: only its top counts.
      const grew = name !== 'next' && Math.abs(box.height - f.height) > 1;
      if (Math.abs(box.top - f.top) > 1 || grew) {
        found.push(`${s.t}ms: ${name} ${f.top}/${f.height} → ${box.top}/${box.height}`);
      }
    }
  }
  return [...new Set(found)].slice(0, 12);
}

async function open(page: Page, intro: boolean) {
  if (!intro) {
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem('intro-seen', '1');
      } catch {
        // see lib/intro
      }
    });
  }
  await page.route('**/*.woff2', async (route) => {
    await new Promise((r) => setTimeout(r, 1200));
    await route.continue();
  });
  await page.goto(`${baseUrl(site)}/`, { waitUntil: 'commit' });
  // From the first render of the hero on.
  await page.locator('#page-title').waitFor({ state: 'attached' });
}

for (const intro of [false, true]) {
  test(`the first screen holds still for 4s${intro ? ' (with the opening)' : ''}`, async ({
    page,
  }) => {
    await open(page, intro);
    expect(moves(await record(page, 4000))).toEqual([]);
  });
}

test('the address bar showing and hiding (±80px) moves nothing', async ({ page }) => {
  await open(page, false);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  const size = page.viewportSize()!;
  const before = await record(page, 100);
  for (const dh of [-80, 80, -80, 0]) {
    await page.setViewportSize({ width: size.width, height: size.height + dh });
    await page.waitForTimeout(250);
  }
  const after = await record(page, 300);
  expect(moves([...before, ...after])).toEqual([]);
  // Static mode is for stretched screenshots, not for an address bar.
  expect(
    await page.evaluate(() => document.documentElement.classList.contains('static-mode')),
  ).toBe(false);
});

test('the document height settles: after load + 1s only sections below the first screen grow', async ({
  page,
}) => {
  await open(page, false);
  await page.waitForLoadState('load');
  await page.waitForTimeout(1000);
  const changes = await page.evaluate(async () => {
    const vh = window.innerHeight;
    const hero = document.querySelector('section[aria-labelledby="page-title"]') as HTMLElement;
    const heroH = hero.offsetHeight;
    const found: string[] = [];
    const ro = new ResizeObserver(() => {
      if (hero.offsetHeight !== heroH) found.push(`hero ${heroH} → ${hero.offsetHeight}`);
      // Growth is allowed only below the first screen: the first screen's content keeps its place.
      const title = document.getElementById('page-title')!.getBoundingClientRect().top;
      if (title > vh) found.push('the headline left the first screen');
    });
    ro.observe(document.body);
    await new Promise((r) => setTimeout(r, 3000));
    ro.disconnect();
    return found;
  });
  expect(changes).toEqual([]);
});

for (const width of [360, 390]) {
  test.describe(`chromium phone ${width}px`, () => {
    test.use({ viewport: { width, height: 800 }, isMobile: false, hasTouch: true });
    test('the first screen holds still for 4s', async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'phone widths in Chromium; WebKit runs the iPhone');
      await open(page, false);
      expect(moves(await record(page, 4000))).toEqual([]);
    });
  });
}
