/**
 * The projects stack ("How it fits together"): on every data set at 360,
 * 768 and 1440 px every project can be picked with the keyboard and the
 * mouse, the panel then shows its name (and tagline), the focus is visible,
 * nothing in the panel is an empty box and no two texts in the section
 * overlap. Enter / a second click opens the project page.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';

import { baseUrl, DATASETS, readSite, squash, VIEWPORTS } from './datasets';

interface RawProject {
  id: string;
  name: string;
  tagline?: unknown;
}

const SECTION = 'section[aria-labelledby="map-title"]';

/** Pairs of text runs in the section that overlap on screen (what a clamp or an ellipsis cuts off aside). */
function overlaps(page: Page): Promise<string[]> {
  return page.evaluate((sel) => {
    // The stack and the panel (the section's heading is a shared component).
    const section = document.querySelector(sel)?.querySelector('[data-reveal="card"]');
    if (!section) return ['no section'];
    /** The part of a rect left after every clipping ancestor (line clamps, ellipses). */
    const visiblePart = (r: DOMRect, el: Element): DOMRect | null => {
      let { left, top, right, bottom } = r;
      for (let a: Element | null = el; a && a !== section; a = a.parentElement) {
        if (getComputedStyle(a).overflow === 'visible') continue;
        const c = a.getBoundingClientRect();
        left = Math.max(left, c.left);
        top = Math.max(top, c.top);
        right = Math.min(right, c.right);
        bottom = Math.min(bottom, c.bottom);
      }
      return right - left >= 1 && bottom - top >= 1
        ? new DOMRect(left, top, right - left, bottom - top)
        : null;
    };
    const runs: { text: string; r: DOMRect; node: Node }[] = [];
    const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent?.trim() ?? '';
      const el = n.parentElement;
      if (!text || !el || el.closest('.visuallyHidden, [aria-hidden="true"]')) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const full of range.getClientRects()) {
        const r = visiblePart(full, el);
        if (!r) continue;
        runs.push({ text: text.slice(0, 30), r, node: n });
      }
    }
    const out: string[] = [];
    // Glyph boxes of neighbouring lines may touch (tight line heights): an
    // overlap counts when it covers over a quarter of the smaller line.
    for (let i = 0; i < runs.length; i++) {
      for (let j = i + 1; j < runs.length; j++) {
        if (runs[i]!.node === runs[j]!.node) continue;
        const a = runs[i]!.r;
        const b = runs[j]!.r;
        const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        const minH = Math.min(a.height, b.height);
        if (x > 1 && y > minH / 4) out.push(`"${runs[i]!.text}" × "${runs[j]!.text}"`);
      }
    }
    return out.slice(0, 5);
  }, SECTION);
}

/** Visible boxes in the panel with neither text nor a drawing. */
function emptyInPanel(panel: Locator): Promise<string[]> {
  return panel.evaluate((root) => {
    const bad: string[] = [];
    for (const el of root.querySelectorAll('*')) {
      if (el.closest('svg')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 12) continue;
      const text = (el as HTMLElement).innerText?.trim() ?? '';
      if (!text && !el.querySelector('svg') && !(el instanceof SVGElement)) {
        bad.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`);
      }
    }
    return bad;
  });
}

for (const dataset of DATASETS) {
  const raw = readSite(dataset.file).projects as RawProject[];
  const byName = (name: string) => raw.find((p) => squash(p.name) === squash(name));

  for (const viewport of VIEWPORTS) {
    test.describe(`stack: ${dataset.name} @${viewport.width}`, () => {
      test.use({ viewport });

      test('every project is picked by keyboard and mouse; the panel follows', async ({ page }) => {
        await page.goto(`${baseUrl(dataset)}/`, { waitUntil: 'networkidle' });
        const section = page.locator(SECTION);
        await section.scrollIntoViewIfNeeded();
        const cards = section.locator('ul[aria-label="Projects"] > li > button');
        await expect(cards).toHaveCount(raw.length);
        const panel = section.locator('#stack-panel');
        const tabs = viewport.width >= 768;
        const attr = tabs ? 'aria-selected' : 'aria-expanded';
        if (tabs) await expect(section.locator('[role="tablist"]')).toHaveCount(1);

        const check = async (i: number) => {
          const card = cards.nth(i);
          await expect(card).toHaveAttribute(attr, 'true');
          const name = squash((await card.locator('span[dir="auto"]').first().innerText()) ?? '');
          const project = byName(name);
          expect(project, `card ${i} "${name}" is a project`).toBeTruthy();
          await expect(panel.locator('h3')).toHaveText(squash(project!.name));
          if (typeof project!.tagline === 'string' && project!.tagline.trim()) {
            await expect(panel).toContainText(squash(project!.tagline).slice(0, 40));
          }
          expect(await emptyInPanel(panel), `empty boxes for ${name}`).toEqual([]);
        };

        // Keyboard: from the picked card, ↓ through the whole list (wrapping), Home/End.
        const start = await cards.evaluateAll(
          (els, a) => els.findIndex((e) => e.getAttribute(a) === 'true'),
          attr,
        );
        expect(start).toBeGreaterThanOrEqual(0);
        await cards.nth(start).focus();
        for (let step = 1; step <= raw.length; step++) {
          await page.keyboard.press('ArrowDown');
          const i = (start + step) % raw.length;
          await expect(cards.nth(i)).toBeFocused();
          await check(i);
        }
        await page.keyboard.press('End');
        await check(raw.length - 1);
        await page.keyboard.press('Home');
        await check(0);
        // The focus ring is visible on the focused card.
        const ring = await page.evaluate(() => {
          const s = getComputedStyle(document.activeElement as Element);
          return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
        });
        expect(ring.style).not.toBe('none');
        expect(ring.width).toBeGreaterThan(0);
        expect(await overlaps(page)).toEqual([]);

        // Mouse: every card in turn (one click picks, it does not leave the page).
        for (let i = raw.length - 1; i >= 0; i--) {
          if ((await cards.nth(i).getAttribute(attr)) === 'true') continue;
          await cards.nth(i).click();
          await check(i);
          expect(new URL(page.url()).hash).toBe('');
        }
        expect(await overlaps(page)).toEqual([]);

        const scrollX = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(scrollX).toBeLessThanOrEqual(0);
      });
    });
  }
}

const site = DATASETS.find((d) => d.name === 'site');
if (!site) throw new Error('site data set missing');

test.describe('stack: opening a project', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('Enter opens the picked project; a second click opens it too', async ({ page }) => {
    const projects = readSite(site.file).projects;
    await page.goto(`${baseUrl(site)}/`, { waitUntil: 'networkidle' });
    const cards = page.locator(`${SECTION} [role="tab"]`);
    const selected = page.locator(`${SECTION} [role="tab"][aria-selected="true"]`);
    await selected.focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/projects\//);
    const id = decodeURIComponent(new URL(page.url()).hash.replace('#/projects/', ''));
    expect(projects.some((p) => p.id === id)).toBe(true);

    await page.goBack();
    await expect(cards).toHaveCount(projects.length);
    const states = await cards.evaluateAll((els) =>
      els.map((e) => e.getAttribute('aria-selected')),
    );
    const other = cards.nth(states.indexOf('false'));
    await other.click();
    await expect(other).toHaveAttribute('aria-selected', 'true');
    await other.click();
    await expect(page).toHaveURL(/#\/projects\//);
  });
});
