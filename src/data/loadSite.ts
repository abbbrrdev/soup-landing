import { normalizeSite } from './normalize';
import type { Site } from './types';

export type LoadResult = { ok: true; site: Site } | { ok: false; reason: string };

/** Data files a developer may switch to with `?data=…` while running `npm run dev`. */
const DEV_DATA_FILES = new Set(['site.json', 'site.stress.json', 'site.synthetic40.json']);

/**
 * Production always loads ./site.json. In dev only, `?data=site.stress.json`
 * (or another whitelisted file served from the project root) swaps the data.
 * `import.meta.env.DEV` is a build-time constant, so this branch is removed
 * from the production bundle entirely.
 */
function dataUrl(): string {
  if (import.meta.env.DEV) {
    const requested = new URLSearchParams(window.location.search).get('data');
    if (requested && DEV_DATA_FILES.has(requested)) return `/${requested}`;
  }
  return './site.json';
}

export async function loadSite(): Promise<LoadResult> {
  let response: Response;
  try {
    // Default cache mode so the <link rel=preload> in index.html is reused.
    response = await fetch(dataUrl());
  } catch {
    return { ok: false, reason: 'network' };
  }
  if (!response.ok) {
    return { ok: false, reason: `http-${response.status}` };
  }
  let raw: unknown;
  try {
    raw = await response.json();
  } catch {
    return { ok: false, reason: 'invalid-json' };
  }
  try {
    return { ok: true, site: normalizeSite(raw) };
  } catch {
    return { ok: false, reason: 'invalid-shape' };
  }
}
