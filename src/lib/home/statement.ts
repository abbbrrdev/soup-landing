import type { Company } from '../../data/types';

/** The company statement under the hero: its tagline/about split into a lead and the rest. */

interface StatementParts {
  /** Dark part before the underlined words. */
  lead: string;
  /** The last 2–3 words of the dark part, drawn with a hand-made underline. */
  marked: string;
  /** Grey continuation; may be empty. */
  rest: string;
}

/** Sentences of a text, keeping their end punctuation. */
export function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?…。！？])\s+/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** A longer grey part is left out (the whole about text is in the About section). */
const MAX_REST = 140;

/** How many of the last words get the underline. */
const MARKED_WORDS = 3;

/**
 * "Name — first sentence of the tagline" in dark, the rest of the tagline in
 * grey. A one-sentence tagline stays dark and the first sentence of `about`
 * becomes the grey part. The grey part is shown only up to MAX_REST
 * characters, never cut. Without a tagline the name alone is dark.
 */
export function statementParts(company: Company): StatementParts {
  const tagline = company.tagline ? sentences(company.tagline) : [];
  const [first, ...more] = tagline;
  const dark = first ? `${company.name} — ${first}` : company.name;
  const grey = more.length > 0 ? more.join(' ') : (sentences(company.about?.[0] ?? '')[0] ?? '');
  const rest = grey.length <= MAX_REST ? grey : '';

  const words = dark.split(/\s+/u);
  // Keep at least one dark word before the underline when there are enough.
  const count = Math.min(MARKED_WORDS, Math.max(1, words.length - 2));
  return {
    lead: words.slice(0, words.length - count).join(' '),
    marked: words.slice(words.length - count).join(' '),
    rest,
  };
}
