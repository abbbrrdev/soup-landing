import type { Company, Project, SiteLink } from '../data/types';

/**
 * Data → view models for the home page sections below the hero. Pure
 * functions: everything shown comes from site.json, the code only decides
 * which projects go where.
 */

/* ---------- statement ---------- */

export interface StatementParts {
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
export const MAX_REST = 140;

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

/* ---------- map ---------- */

/** The project the map shows first: first featured, else first released, else the first one. */
export function defaultMapProject(projects: readonly Project[]): Project | undefined {
  return (
    projects.find((p) => p.featured) ?? projects.find((p) => p.status === 'released') ?? projects[0]
  );
}

/* ---------- chapters ---------- */

/** At most this many chapters; with more projects only featured ones get a chapter. */
export const MAX_CHAPTERS = 6;

/**
 * Projects (already in home order) that get a chapter: every one when there
 * are at most six, otherwise the featured ones, at most six.
 */
export function chapterProjects(projects: readonly Project[]): Project[] {
  if (projects.length <= MAX_CHAPTERS) return [...projects];
  return projects.filter((p) => p.featured).slice(0, MAX_CHAPTERS);
}

/* ---------- link catalogue ---------- */

export type CatalogKey = 'start' | 'read' | 'code' | 'watch' | 'talk' | 'other';

const CATALOG_ORDER: readonly CatalogKey[] = ['start', 'read', 'code', 'watch', 'talk', 'other'];

export const CATALOG_TITLES: Record<CatalogKey, string> = {
  start: 'Get started',
  read: 'Read',
  code: 'Code',
  watch: 'Watch',
  talk: 'Talk',
  other: 'Other',
};

const KIND_COLUMN: Record<string, CatalogKey> = {
  site: 'start',
  download: 'start',
  docs: 'read',
  paper: 'read',
  github: 'code',
  video: 'watch',
  community: 'talk',
  social: 'talk',
};

export function catalogKey(kind: string): CatalogKey {
  return KIND_COLUMN[kind] ?? 'other';
}

export interface CatalogEntry {
  link: SiteLink;
  /** Name of the project the link belongs to; undefined for company links. */
  projectName: string | undefined;
  projectId: string | undefined;
}

export interface CatalogColumn {
  key: CatalogKey;
  title: string;
  entries: CatalogEntry[];
}

/** Company links first, then project links in home order, sorted into columns by kind; empty columns dropped. */
export function catalogColumns(company: Company, projects: readonly Project[]): CatalogColumn[] {
  const columns = new Map<CatalogKey, CatalogEntry[]>(CATALOG_ORDER.map((k) => [k, []]));
  const add = (link: SiteLink, project: Project | undefined) =>
    columns.get(catalogKey(link.kind))?.push({
      link,
      projectName: project?.name,
      projectId: project?.id,
    });
  company.links.forEach((link) => add(link, undefined));
  projects.forEach((project) => project.links.forEach((link) => add(link, project)));
  return CATALOG_ORDER.map((key) => ({
    key,
    title: CATALOG_TITLES[key],
    entries: columns.get(key) ?? [],
  })).filter((c) => c.entries.length > 0);
}

/** One project's own links in the same columns ("Everything else" on its page), without its name on each. */
export function projectLinkColumns(project: Project): CatalogColumn[] {
  return catalogColumns(
    { name: '', tagline: undefined, about: undefined, contactEmail: undefined, links: [] },
    [project],
  ).map((column) => ({
    ...column,
    entries: column.entries.map((e) => ({ ...e, projectName: undefined, projectId: undefined })),
  }));
}

/* ---------- call to action ---------- */

/** The project for "Start with one command": first released one with install, else first beta one. */
export function ctaProject(projects: readonly Project[]): Project | undefined {
  return (
    projects.find((p) => p.install && p.status === 'released') ??
    projects.find((p) => p.install && p.status === 'beta')
  );
}
