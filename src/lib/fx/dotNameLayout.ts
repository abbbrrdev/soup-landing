/**
 * Layout of the company name drawn in dots: one line, or two (split at the
 * space nearest the middle) when the name is longer than 14 characters; the
 * largest font size whose widest line fits the width (binary search). A long
 * name is never cut, only made smaller.
 */

export interface DotNameLayout {
  lines: string[];
  fontSize: number;
  lineHeight: number;
  /** Height of the text block in CSS px (without padding). */
  height: number;
}

const TWO_LINES_FROM = 15;
const LINE_HEIGHT = 0.95;
const MIN_SIZE = 10;

/** Splits at the space nearest the middle; one line when there is no space. */
export function splitName(name: string): string[] {
  const text = name.trim().replace(/\s+/g, ' ');
  if ([...text].length < TWO_LINES_FROM || !text.includes(' ')) return [text];
  const middle = text.length / 2;
  let best = -1;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === ' ' && (best < 0 || Math.abs(i - middle) < Math.abs(best - middle))) best = i;
  }
  return [text.slice(0, best), text.slice(best + 1)];
}

/**
 * @param measure width in CSS px of `text` at `size` px
 * @param maxSize largest font size wanted (the block should not dwarf the page)
 */
export function layoutName(
  name: string,
  width: number,
  measure: (text: string, size: number) => number,
  maxSize: number,
): DotNameLayout {
  const lines = splitName(name);
  const fits = (size: number) => lines.every((line) => measure(line, size) <= width);
  let lo = MIN_SIZE;
  let hi = Math.max(MIN_SIZE, maxSize);
  if (fits(hi)) lo = hi;
  else {
    for (let i = 0; i < 24 && hi - lo > 0.5; i += 1) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
  }
  const fontSize = Math.floor(lo);
  const lineHeight = Math.ceil(fontSize * LINE_HEIGHT);
  return { lines, fontSize, lineHeight, height: lineHeight * lines.length };
}
