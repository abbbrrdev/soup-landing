export interface ParsedHighlight {
  prefix: string;
  number: number;
  decimals: number;
  suffix: string;
}

const NUMBER_PATTERN = /^(\D*)(\d[\d,]*(?:\.\d+)?)(.*)$/s;

/** Splits a highlight value like "~3.32 GB" into an animatable number plus its text shell. */
export function parseHighlightValue(value: string): ParsedHighlight | undefined {
  const match = NUMBER_PATTERN.exec(value);
  if (!match) return undefined;
  const [, prefix = '', digits = '', suffix = ''] = match;
  const clean = digits.replace(/,/g, '');
  const number = Number(clean);
  if (!Number.isFinite(number)) return undefined;
  const decimals = clean.includes('.') ? clean.split('.')[1]!.length : 0;
  return { prefix, number, decimals, suffix };
}
