import { readFileSync } from 'node:fs';

export interface Dataset {
  name: string;
  file: string;
  port: number;
}

/** Each data set is served from its own copy of dist/ (see serve-dataset.mjs). */
export const DATASETS: Dataset[] = [
  { name: 'site', file: 'public/site.json', port: 4301 },
  { name: 'stress', file: 'site.stress.json', port: 4302 },
  { name: 'synthetic40', file: 'site.synthetic40.json', port: 4303 },
  // Only the required fields: company.name; id, name, status of one project.
  { name: 'minimal', file: 'tests/data/site.minimal.json', port: 4304 },
  // Two projects, partly filled; empty strings, empty lists, an empty contact.
  { name: 'partial', file: 'tests/data/site.partial.json', port: 4305 },
];

export const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

interface RawProject {
  id: string;
  name: string;
  summary?: unknown;
  image?: unknown;
}

interface RawSite {
  company: {
    name: string;
    tagline?: unknown;
    about?: unknown;
    contact?: { email?: unknown } | null;
    links?: unknown;
  };
  projects: RawProject[];
}

export function readSite(file: string): RawSite {
  return JSON.parse(readFileSync(file, 'utf8')) as RawSite;
}

export function baseUrl(d: Dataset): string {
  return `http://127.0.0.1:${d.port}`;
}

/** Collapses whitespace the way rendered text does. */
export function squash(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
