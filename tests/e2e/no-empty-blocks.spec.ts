/**
 * Robustness: nothing on the page is an empty box, whatever the data leaves
 * out. On every data set (including only the required fields), on the home
 * page before any scrolling (what a full-page screenshot sees) and after a
 * real scroll to the end, and on every project page:
 * - every visible section has content besides its heading and eyebrow,
 *   every card and heading has text;
 * - every in-page link (nav, hero buttons) has a target on the page;
 * - no visible block taller than 120px is without text or a picture
 *   (the hero scene and the pixel transitions between sections aside);
 * - About exists exactly when the data has an about text, an email or a link.
 */
import { expect, type Page, test } from '@playwright/test';

import { baseUrl, DATASETS, readSite } from './datasets';
import { scrollInput } from './scroll';

const MAX_EMPTY = 120;

interface Problems {
  sections: string[];
  cards: string[];
  headings: string[];
  links: string[];
  blocks: string[];
}

/** Everything empty on the current page, described for the failure message. */
function findEmpty(page: Page, homeIds: string[] = []): Promise<Problems> {
  return page.evaluate(
    ([maxEmpty, ids]) => {
      const describe = (el: Element) => {
        const r = el.getBoundingClientRect();
        const cls = typeof el.className === 'string' ? el.className.split(' ')[0] : '';
        return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}.${cls} ${Math.round(r.height)}px @${Math.round(r.top + window.scrollY)}`;
      };
      const visible = (el: Element) => {
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) return false;
        for (let n: Element | null = el; n; n = n.parentElement) {
          const s = getComputedStyle(n);
          if (s.display === 'none' || s.visibility === 'hidden') return false;
        }
        return true;
      };
      const text = (el: Element) =>
        (el as HTMLElement).innerText?.replace(/\s+/g, ' ').trim() ?? '';
      const inked = (canvas: HTMLCanvasElement) => {
        if (canvas.width === 0 || canvas.height === 0) return false;
        try {
          const ctx = canvas.getContext('2d');
          if (!ctx) return true; // a WebGL canvas: assume it draws
          const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
          for (let i = 3; i < data.length; i += 4 * 7) if ((data[i] ?? 0) > 0) return true;
          return false;
        } catch {
          return true;
        }
      };
      /** A picture, drawing or background somewhere in the subtree. */
      const hasMedia = (root: Element) => {
        const nodes = [root, ...root.querySelectorAll('*')];
        return nodes.some((n) => {
          if (!visible(n)) return false;
          if (n instanceof HTMLImageElement) return Boolean(n.currentSrc || n.getAttribute('src'));
          if (n instanceof HTMLCanvasElement) return inked(n);
          if (n instanceof SVGSVGElement || n instanceof HTMLVideoElement) return true;
          return getComputedStyle(n).backgroundImage.includes('url(');
        });
      };
      // The hero scene, the pixel transitions, decor pictures, and layers laid
      // over or under the content that are hidden from assistive tech (clouds
      // behind About, the reveal's overlay canvas).
      const decorative = (el: Element) => {
        if (el.closest('[data-edge], [data-decor], section[aria-labelledby="page-title"]'))
          return true;
        if (el.closest('svg') && !(el instanceof SVGSVGElement)) return true;
        for (let n: Element | null = el; n; n = n.parentElement) {
          const layer = ['absolute', 'fixed'].includes(getComputedStyle(n).position);
          if (layer && n.closest('[aria-hidden="true"]')) return true;
        }
        return false;
      };

      const problems: Problems = { sections: [], cards: [], headings: [], links: [], blocks: [] };

      // Sections: content besides the heading that names them and what comes before it (the eyebrow).
      for (const section of document.querySelectorAll('section')) {
        if (!visible(section)) continue;
        const headingId = section.getAttribute('aria-labelledby');
        // The statement under the hero is a heading only: the company's own words.
        if (headingId === 'statement-title') continue;
        const heading = headingId
          ? document.getElementById(headingId)
          : section.querySelector('h2');
        // The section's text without the heading and everything before it (eyebrow labels).
        let rest = text(section);
        if (heading && section.contains(heading)) {
          const before: string[] = [];
          let n: Element | null = heading;
          while (n && n !== section) {
            for (let s = n.previousElementSibling; s; s = s.previousElementSibling)
              before.push(text(s));
            n = n.parentElement;
          }
          for (const t of [text(heading), ...before]) if (t) rest = rest.replace(t, '');
        }
        const mediaOutsideHeading = [...section.querySelectorAll('img, canvas, video')].some(
          (m) => !heading?.contains(m) && !decorative(m) && visible(m) && hasMedia(m),
        );
        if (!rest.trim() && !mediaOutsideHeading) problems.sections.push(describe(section));
      }

      // Cards and headings: text.
      for (const card of document.querySelectorAll('article, aside, li')) {
        if (!visible(card) || decorative(card) || card.closest('[aria-hidden="true"]')) continue;
        if (!text(card) && !hasMedia(card)) problems.cards.push(describe(card));
      }
      for (const h of document.querySelectorAll('h1, h2, h3, h4')) {
        if (visible(h) && !text(h)) problems.headings.push(describe(h));
      }

      // In-page links lead somewhere on this page.
      for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
        const href = a.getAttribute('href') ?? '';
        if (href.startsWith('#/') || href === '#') continue;
        const id = decodeURIComponent(href.slice(1));
        // From a project page, the nav leads back to the home page's sections.
        if (!document.getElementById(id) && !ids.includes(id)) {
          problems.links.push(`${text(a) || a.getAttribute('aria-label')} → ${href}`);
        }
      }

      // Tall blocks with nothing visible in them.
      for (const el of document.body.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (r.height <= maxEmpty || r.width <= maxEmpty || decorative(el) || !visible(el)) continue;
        if (['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName)) continue;
        if (!text(el) && !hasMedia(el)) problems.blocks.push(describe(el));
      }
      return problems;
    },
    [MAX_EMPTY, homeIds] as const,
  );
}

function expectNone(found: Problems, where: string) {
  expect(found.sections, `${where}: sections with only a heading`).toEqual([]);
  expect(found.cards, `${where}: empty cards`).toEqual([]);
  expect(found.headings, `${where}: empty headings`).toEqual([]);
  expect(found.links, `${where}: in-page links without a target`).toEqual([]);
  expect(found.blocks, `${where}: blocks > ${MAX_EMPTY}px with nothing in them`).toEqual([]);
}

for (const dataset of DATASETS) {
  const site = readSite(dataset.file);
  const { company } = site;
  const filled = (v: unknown) =>
    (typeof v === 'string' && v.trim() !== '') ||
    (Array.isArray(v) && v.some((x) => typeof x === 'string' && x.trim() !== ''));
  // An about text, an email, or a link with a url (an unsafe one is still shown, as text).
  const hasAbout =
    filled(company.about) ||
    filled(company.contact?.email) ||
    (Array.isArray(company.links) &&
      company.links.some(
        (l: unknown) =>
          typeof l === 'object' &&
          l !== null &&
          typeof (l as { url?: unknown }).url === 'string' &&
          (l as { url: string }).url !== '',
      ));

  for (const width of [360, 1440]) {
    test.describe(`no empty blocks: ${dataset.name} @${width}`, () => {
      test.use({ viewport: { width, height: width === 360 ? 800 : 900 } });

      test('home, before and after scrolling', async ({ page }) => {
        test.setTimeout(120_000);
        await page.goto(`${baseUrl(dataset)}/`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(1200);
        expectNone(await findEmpty(page), 'home, not scrolled');

        // About: there exactly when the data has something for it, and so are the links to it.
        await expect(page.locator('#about')).toHaveCount(hasAbout ? 1 : 0);
        if (!hasAbout) {
          await expect(page.locator('a[href="#about"]')).toHaveCount(0);
          await expect(page.getByText('Who is behind')).toHaveCount(0);
        }

        await page.mouse.move(width / 2, 300);
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        for (let y = 0; y < height; y += 700) {
          await scrollInput(page, 700);
          await page.waitForTimeout(60);
        }
        await page.waitForTimeout(1200);
        expectNone(await findEmpty(page), 'home, scrolled to the end');
      });

      test('every project page', async ({ page }) => {
        test.setTimeout(180_000);
        await page.goto(`${baseUrl(dataset)}/`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(800);
        const homeIds = await page.evaluate(() =>
          [...document.querySelectorAll('#main [id]')].map((e) => e.id),
        );
        for (const p of site.projects) {
          await page.goto(`${baseUrl(dataset)}/#/projects/${encodeURIComponent(p.id)}`);
          await expect(page.locator('h1#page-title')).toBeVisible();
          await page.waitForTimeout(300);
          expectNone(await findEmpty(page, homeIds), `project ${p.id}`);
        }
      });
    });
  }
}
