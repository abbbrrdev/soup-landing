import type { CSSProperties } from 'react';

/** Inline styles that also set CSS custom properties (`--name`), typed without a cast. */
export type CSSVars = CSSProperties & Record<`--${string}`, string | number>;
