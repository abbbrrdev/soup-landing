/**
 * The reveal under fast, momentum scrolling (a phone's flick, big wheel
 * steps in quick series): a block is hidden only while it is far below the
 * screen — its top more than 1.5 viewport heights down at the moment it is
 * hidden — so nothing on screen or about to come in is ever shown and then
 * hidden. And nothing on screen moves by itself: a block's place on the page
 * stays put while it is in view (hiding and assembling never shift it, and
 * no section arriving late pushes it); sticky panels aside.
 *
 * Sampled every 16ms and every frame. Chromium flicks with real touch
 * gestures (CDP, with their fling), mobile WebKit with touch events and a
 * decaying scroll, desktop engines with large wheel steps in quick series.
 */
import { expect, type Page, test } from '@playwright/test';

import { baseUrl, DATASETS } from './datasets';

const site = DATASETS[0]!;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {
      // see lib/intro
    }
    const SELECTOR = '[data-reveal], h1, h2, h3, h4, p, dl > div';
    const HIDE_BELOW = 1.5;
    const ids = new WeakMap<Element, number>();
    const names = new Map<number, string>();
    const last = new Map<number, string>();
    const pos = new Map<number, number>();
    const problems: string[] = [];
    const reported = new Set<string>();
    const assembled = new Set<number>();
    const hidden = { count: 0 };
    let next = 0;
    const report = (key: string, text: string) => {
      if (reported.has(key)) return;
      reported.add(key);
      problems.push(text);
    };
    const inScope = (el: Element) =>
      !!el.closest('main, footer') && !el.closest('[data-reveal-skip], nav');
    const idOf = (el: Element) => {
      let id = ids.get(el);
      if (id === undefined) {
        id = next++;
        ids.set(el, id);
        names.set(
          id,
          `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 32)}"`,
        );
      }
      return id;
    };
    // Sticky panels (a chapter's window, the map) move on the page by design.
    const stickyCache = new WeakMap<Element, boolean>();
    const inSticky = (el: Element): boolean => {
      const known = stickyCache.get(el);
      if (known !== undefined) return known;
      let sticky = false;
      for (let e: Element | null = el; e; e = e.parentElement) {
        if (getComputedStyle(e).position === 'sticky') {
          sticky = true;
          break;
        }
      }
      stickyCache.set(el, sticky);
      return sticky;
    };
    const stateOf = (el: HTMLElement): string => {
      if (el.querySelector(':scope > canvas.rv-cover')) return 'hidden';
      if (el.classList.contains('rv-run')) return 'assembling';
      if (el.classList.contains('rv-wait')) return 'hidden';
      for (let e: Element | null = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return 'hidden';
      }
      return 'shown';
    };
    const sample = () => {
      const vh = window.innerHeight;
      const seenNow = new Set<number>();
      document.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => {
        if (!inScope(el)) return;
        const r = el.getBoundingClientRect();
        if (r.height === 0 || r.bottom <= 0 || r.top >= vh) return;
        const id = idOf(el);
        seenNow.add(id);
        const now = stateOf(el);
        if (now === 'assembling') assembled.add(id);
        const before = last.get(id);
        if (before === 'shown' && now !== 'shown') {
          report(`h${id}`, `${names.get(id)}: shown → ${now} at scrollY ${Math.round(scrollY)}`);
        }
        if (before !== 'shown') last.set(id, now);
        // Its place on the page; scrolling moves it on screen, never on the page.
        const y = r.top + scrollY;
        const was = pos.get(id);
        if (was !== undefined && Math.abs(y - was) > 2 && !inSticky(el)) {
          report(
            `j${id}`,
            `${names.get(id)}: moved ${Math.round(y - was)}px on the page while in view`,
          );
        }
        pos.set(id, y);
      });
      // Out of view: its next appearance starts a new record of its place.
      for (const id of [...pos.keys()]) if (!seenNow.has(id)) pos.delete(id);
    };
    setInterval(sample, 16);
    const frame = () => {
      sample();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    // The moment a block is hidden: where is it?
    const checkHidden = (el: Element) => {
      if (!(el instanceof HTMLElement) || !inScope(el)) return;
      const top = el.getBoundingClientRect().top;
      if (top < HIDE_BELOW * window.innerHeight) {
        const id = idOf(el);
        report(
          `n${id}`,
          `${names.get(id)}: hidden ${Math.round(top)}px from the top of a ${window.innerHeight}px viewport`,
        );
      }
    };
    new MutationObserver((records) => {
      for (const rec of records) {
        if (rec.type === 'attributes') {
          const el = rec.target as HTMLElement;
          const had = (rec.oldValue ?? '').split(/\s+/).includes('rv-wait');
          if (!had && el.classList.contains('rv-wait') && !el.classList.contains('rv-run')) {
            hidden.count += 1;
            checkHidden(el);
          }
        } else {
          rec.addedNodes.forEach((n) => {
            if (n instanceof HTMLCanvasElement && n.classList.contains('rv-cover')) {
              hidden.count += 1;
              checkHidden(n.parentElement!);
            }
          });
        }
      }
    }).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class'],
      attributeOldValue: true,
    });
    Object.assign(window, {
      revealProblems: problems,
      revealAssembled: assembled,
      revealHidden: hidden,
    });
  });
});

type Flick = (dy: number) => Promise<void>;

async function flicker(page: Page, browserName: string, isMobile: boolean): Promise<Flick> {
  const size = page.viewportSize()!;
  if (browserName === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    return async (dy) => {
      await cdp.send('Input.synthesizeScrollGesture', {
        x: Math.round(size.width / 2),
        y: Math.round(size.height * 0.7),
        yDistance: -dy,
        speed: 6000,
        gestureSourceType: isMobile ? 'touch' : 'mouse',
        preventFling: false,
      });
    };
  }
  if (isMobile) {
    // Touch events, then momentum: a scroll that decays frame by frame.
    return (dy) =>
      page.evaluate(
        (total) =>
          new Promise<void>((done) => {
            window.dispatchEvent(new Event('touchstart'));
            window.dispatchEvent(new Event('touchmove'));
            let v = total * 0.12;
            let left = total;
            const step = () => {
              const d = Math.min(left, Math.max(4, v));
              window.scrollBy({ top: d, behavior: 'instant' });
              left -= d;
              v *= 0.9;
              if (left > 1 && v > 2) requestAnimationFrame(step);
              else done();
            };
            requestAnimationFrame(step);
          }),
        dy,
      );
  }
  await page.mouse.move(size.width / 2, size.height / 2);
  return async (dy) => {
    for (let i = 0; i < 5; i += 1) {
      await page.mouse.wheel(0, dy / 5);
      await page.waitForTimeout(16);
    }
  };
}

const problems = (page: Page) =>
  page.evaluate(() => (window as unknown as { revealProblems: string[] }).revealProblems);

test('fast flicks and momentum: nothing near the screen is hidden, nothing in view moves', async ({
  page,
  browserName,
  isMobile,
}) => {
  test.setTimeout(120_000);
  await page.goto(`${baseUrl(site)}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const flick = await flicker(page, browserName, isMobile);
  const vh = page.viewportSize()!.height;
  // The first flicks arm the reveal while the page is already moving fast.
  await flick(1.6 * vh);
  await flick(2.4 * vh);
  await page.waitForTimeout(30);
  await flick(2.4 * vh);
  for (let i = 0; i < 60; i += 1) {
    const atEnd = await page.evaluate(
      () => scrollY + innerHeight >= document.documentElement.scrollHeight - 2,
    );
    if (atEnd) break;
    await flick(1.2 * vh);
    await page.waitForTimeout(i % 3 === 0 ? 33 : 200);
  }
  await page.waitForTimeout(1200);
  expect(await problems(page)).toEqual([]);
  // The reveal is still on: blocks far below were hidden for it. Blocks that
  // come in during a flick are shown finished (lib/fx/scrollSpeed), so fast
  // flicks need not assemble anything; a calm scroll does (reveal.spec,
  // lowend.spec).
  const hidden = await page.evaluate(
    () => (window as unknown as { revealHidden: { count: number } }).revealHidden.count,
  );
  expect(hidden).toBeGreaterThan(5);
});
