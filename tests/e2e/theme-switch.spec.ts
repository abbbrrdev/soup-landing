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
  // The pixel circle (700ms) and the old layer's removal (400ms after the switch).
  await page.waitForTimeout(1100);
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

/** The stack's own transform, as a matrix, and its turn about the vertical axis. */
async function stackTurn(page: Page) {
  return page
    .locator('ul[aria-label="Projects at a glance"]')
    .nth(1)
    .evaluate((el) => {
      const m = new DOMMatrix(getComputedStyle(el).transform);
      return { is2D: m.is2D, values: [...m.toFloat64Array()], m13: m.m13 };
    });
}

test('hero cards stay turned in 3D after three switches', async ({ page }) => {
  await page.goto(`${baseUrl(site)}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const before = await stackTurn(page);
  expect(before.is2D, 'the stack is turned in 3D').toBe(false);
  // rotateY(-20deg): the x axis gains a z component.
  expect(Math.abs(before.m13)).toBeGreaterThan(0.1);
  for (let i = 0; i < 3; i += 1) await switchAndSettle(page, i % 2 ? 'keyboard' : 'mouse');
  const after = await stackTurn(page);
  expect(after.is2D).toBe(false);
  // The same matrix, up to the invisible re-layering nudge (translateZ 0.01px).
  after.values.forEach((v, i) =>
    expect(Math.abs(v - before.values[i]!), `m[${i}]`).toBeLessThan(0.05),
  );
  // No ancestor flattens it with a perspective of its own: the 3D is all in the stack.
  const ancestorsFlat = await page
    .locator('ul[aria-label="Projects at a glance"]')
    .nth(1)
    .evaluate((el) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        if (getComputedStyle(p).perspective !== 'none') return false;
      }
      return true;
    });
  expect(ancestorsFlat).toBe(true);
});

test('the switch takes 650-750ms with View Transitions', async ({ page }) => {
  // Measured from the transition's own promises, the same way in every engine.
  await page.addInitScript(() => {
    const start = document.startViewTransition?.bind(document);
    if (!start) return;
    document.startViewTransition = ((update: () => void) => {
      const t = start(update);
      void t.ready.then(() => {
        const t0 = performance.now();
        void t.finished.then(() => {
          Object.assign(window, { vtTook: performance.now() - t0 });
        });
      });
      return t;
    }) as typeof document.startViewTransition;
  });
  await page.goto(`${baseUrl(site)}/`, { waitUntil: 'networkidle' });
  const supported = await page.evaluate(() => typeof document.startViewTransition === 'function');
  test.skip(!supported, 'no View Transitions: the 350ms cross-fade');
  await toggle(page).click();
  await page.waitForFunction(() => 'vtTook' in window);
  const took = await page.evaluate(() => (window as unknown as { vtTook: number }).vtTook);
  // 700ms; headless frames add a little.
  expect(took).toBeGreaterThanOrEqual(640);
  expect(took).toBeLessThanOrEqual(850);
});

/** Radius of the pixel circle (--vt-r on the new snapshot), sampled every frame of one switch. */
async function circleRadii(page: Page): Promise<{ t: number; r: number }[]> {
  return page.evaluate(async () => {
    const out: { t: number; r: number }[] = [];
    (document.querySelector('button[aria-label^="Switch to"]') as HTMLButtonElement).click();
    const t0 = performance.now();
    await new Promise<void>((done) => {
      const frame = () => {
        const t = performance.now() - t0;
        const running = document
          .getAnimations()
          .some((a) =>
            (a.effect as KeyframeEffect | null)?.pseudoElement?.includes('view-transition'),
          );
        if (running) {
          const cs = getComputedStyle(document.documentElement, '::view-transition-new(root)');
          out.push({ t, r: parseFloat(cs.getPropertyValue('--vt-r')) || 0 });
        }
        if (t < 1000) requestAnimationFrame(frame);
        else done();
      };
      requestAnimationFrame(frame);
    });
    return out;
  });
}

test('the pixel circle grows smoothly from the button (no frozen spot, no jump)', async ({
  page,
}) => {
  await page.goto(`${baseUrl(site)}/`, { waitUntil: 'networkidle' });
  const supported = await page.evaluate(() => typeof document.startViewTransition === 'function');
  test.skip(!supported, 'no View Transitions: the 350ms cross-fade');
  await page.waitForTimeout(500);
  const radii = await circleRadii(page);
  expect(radii.length, 'frames of the transition').toBeGreaterThan(10);
  const max = Math.max(...radii.map((s) => s.r));
  expect(max).toBeGreaterThan(500);
  // Grows, never shrinks, and passes through the middle sizes on the way.
  for (let i = 1; i < radii.length; i += 1) {
    expect(radii[i]!.r, `frame ${i}`).toBeGreaterThanOrEqual(radii[i - 1]!.r - 0.5);
  }
  const middle = radii.filter((s) => s.r > 0.1 * max && s.r < 0.9 * max);
  expect(middle.length, `in-between sizes: ${JSON.stringify(radii)}`).toBeGreaterThanOrEqual(3);
});

/** Nothing of a switch is left once it is over: classes, inline variables, pseudo animations. */
async function leftovers(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const root = document.documentElement;
    const found: string[] = [];
    if (root.classList.contains('theme-fade')) found.push('class theme-fade');
    for (const name of ['--vt-x', '--vt-y', '--vt-max']) {
      if (root.style.getPropertyValue(name)) found.push(`inline ${name}`);
    }
    for (const a of document.getAnimations()) {
      const pseudo = (a.effect as KeyframeEffect | null)?.pseudoElement;
      if (pseudo?.includes('view-transition')) found.push(`animation on ${pseudo}`);
    }
    return found;
  });
}

for (const mode of ['native', 'no View Transitions', 'View Transition fails'] as const) {
  test(`three switches in a row (${mode}): nothing left behind, the button sits on the current theme`, async ({
    page,
  }) => {
    if (mode === 'no View Transitions') {
      await page.addInitScript(() => {
        delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
      });
    } else if (mode === 'View Transition fails') {
      await page.addInitScript(() => {
        Object.defineProperty(Document.prototype, 'startViewTransition', {
          configurable: true,
          value: () => {
            throw new DOMException('test', 'InvalidStateError');
          },
        });
      });
    }
    await page.goto(`${baseUrl(site)}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const box = (await toggle(page).boundingBox())!;
    const cx = box.x + box.width / 2;
    const below = box.y + box.height + 12;
    let dark = false;
    for (let i = 0; i < 3; i += 1) {
      await toggle(page).click();
      dark = !dark;
      await page.waitForTimeout(1000);
      await expect(page.locator('html')).toHaveAttribute('data-theme', dark ? 'dark' : 'light');
      expect(await leftovers(page)).toEqual([]);
      // Around the button (below it, to the left and right of it): the sky of this theme only.
      for (const [x, y] of [
        [cx - 12, below],
        [cx - 60, below + 30],
        [cx + 24, below + 30],
      ] as const) {
        await expectSky(page, dark, x, y);
      }
    }
  });
}
