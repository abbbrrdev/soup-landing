/**
 * What the reveal animates (lib/fx/reveal, revealEngine): an element with
 * data-reveal ("card", "group" or "image"), or a heading / paragraph /
 * definition row (h1–h4, p, dl > div) — the outermost one only, so the text
 * inside a card is never animated twice. Page content only (main, footer);
 * areas with data-reveal-skip (the hero, the project header), the nav and
 * screen-reader-only text are left alone.
 */

const SELECTOR = '[data-reveal], h1, h2, h3, h4, p, dl > div';
const SCOPE = 'main, footer';

export function revealBlocks(root: ParentNode = document): HTMLElement[] {
  const found = new Set<HTMLElement>();
  root.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => {
    if (!el.closest(SCOPE) || el.closest('[data-reveal-skip], nav, .visuallyHidden')) return;
    found.add(el);
  });
  return [...found].filter((el) => {
    for (let p = el.parentElement; p; p = p.parentElement) if (found.has(p)) return false;
    return true;
  });
}
