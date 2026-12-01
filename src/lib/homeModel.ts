import type { Company, Project, SiteLink } from '../data/types';
import { safeUrl } from './safeUrl';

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

export type CatalogKey = 'start' | 'read' | 'code' | 'watch' | 'talk' | 'write' | 'other';

const CATALOG_ORDER: readonly CatalogKey[] = [
  'start',
  'read',
  'code',
  'watch',
  'talk',
  'write',
  'other',
];

export const CATALOG_TITLES: Record<CatalogKey, string> = {
  start: 'Get started',
  read: 'Read',
  code: 'Code',
  watch: 'Watch',
  talk: 'Talk',
  write: 'Write',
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
  email: 'write',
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

/** The contact address as a link for the "Write" column. */
function emailLink(email: string | undefined): SiteLink | undefined {
  return email ? { kind: 'email', label: email, url: `mailto:${email}` } : undefined;
}

/** Small mono caption under a catalogue link: its project, else its domain ("email" for an address). */
export function linkCaption(entry: CatalogEntry): string | undefined {
  if (entry.projectName) return entry.projectName;
  try {
    const url = new URL(entry.link.url.trim());
    if (url.protocol === 'mailto:') return 'email';
    if (url.protocol === 'http:' || url.protocol === 'https:')
      return url.hostname.replace(/^www\./, '');
  } catch {
    // Not a URL: no caption.
  }
  return undefined;
}

/**
 * Company links first, then project links in home order, sorted into columns
 * by kind, then the contact address ("Write"); empty columns dropped.
 */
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
  const email = emailLink(company.contactEmail);
  if (email) add(email, undefined);
  return CATALOG_ORDER.map((key) => ({
    key,
    title: CATALOG_TITLES[key],
    entries: columns.get(key) ?? [],
  })).filter((c) => c.entries.length > 0);
}

/** One project's own links in the same columns ("Everything else" on its page), without its name on each. */
export function projectLinkColumns(project: Project, contactEmail?: string): CatalogColumn[] {
  return catalogColumns(
    { name: '', tagline: undefined, about: undefined, contactEmail, links: [] },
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

/** Every project with an install command, in home order (the tabs of the install terminal). */
export function installProjects(projects: readonly Project[]): Project[] {
  return projects.filter((p) => p.install);
}

/* ---------- tag ribbon ---------- */

export interface RibbonTag {
  tag: string;
  /** Status of the projects this tag belongs to most often (first one on a tie). */
  status: string;
}

/** Every tag once (case-insensitive, first spelling kept), most used first. */
export function tagRibbon(projects: readonly Project[]): RibbonTag[] {
  const byKey = new Map<
    string,
    { tag: string; count: number; first: number; statuses: Map<string, number> }
  >();
  let order = 0;
  for (const project of projects) {
    for (const tag of project.tags) {
      const key = tag.trim().toLocaleLowerCase();
      if (!key) continue;
      const entry = byKey.get(key) ?? {
        tag: tag.trim(),
        count: 0,
        first: order++,
        statuses: new Map(),
      };
      entry.count += 1;
      entry.statuses.set(project.status, (entry.statuses.get(project.status) ?? 0) + 1);
      byKey.set(key, entry);
    }
  }
  return [...byKey.values()]
    .sort((a, b) => b.count - a.count || a.first - b.first)
    .map((e) => {
      let status = '';
      let best = 0;
      for (const [s, n] of e.statuses) {
        if (n > best) {
          best = n;
          status = s;
        }
      }
      return { tag: e.tag, status };
    });
}

/* ---------- footer and status bar ---------- */

export interface FooterFacts {
  /** First sentence of `about`. */
  about: string | undefined;
  year: number;
  /** The license, when every project has the same one. */
  license: string | undefined;
}

export function footerFacts(
  company: Company,
  projects: readonly Project[],
  now = new Date(),
): FooterFacts {
  const years = projects
    .map((p) => /^(\d{4})-\d{2}-\d{2}$/.exec(p.updated ?? '')?.[1])
    .filter((y): y is string => Boolean(y))
    .map(Number);
  const licenses = new Set(projects.map((p) => p.license));
  const [only] = [...licenses];
  return {
    about: sentences(company.about?.[0] ?? '')[0],
    year: years.length > 0 ? Math.max(...years) : now.getFullYear(),
    license: projects.length > 0 && licenses.size === 1 && only ? only : undefined,
  };
}

/** "Acme Labs" → "acme-labs": the company name as a lowercase, terminal-style slug. */
export function companySlug(name: string): string {
  return name.trim().toLocaleLowerCase().replace(/\s+/g, '-');
}

/* ---------- a project's "read more" link ---------- */

export interface DocsLink {
  href: string;
  /** Interface words: "Read the docs" for docs, "Open the site" for a site. */
  text: string;
}

/** The project's first usable docs link, else its first usable site link. */
export function docsLink(project: Project): DocsLink | undefined {
  for (const kind of ['docs', 'site'] as const) {
    for (const link of project.links) {
      const href = link.kind === kind ? safeUrl(link.url) : undefined;
      if (href) return { href, text: kind === 'docs' ? 'Read the docs' : 'Open the site' };
    }
  }
  return undefined;
}

/* ---------- "Read the source" ---------- */

export interface SourceLinks {
  /** The code: the company's GitHub link, else the project's, else any project's. */
  code: CatalogEntry;
  /** A paper, when there is one (the project's first, else any project's). */
  paper: CatalogEntry | undefined;
}

export function sourceLinks(
  company: Company,
  projects: readonly Project[],
  selected: Project | undefined,
): SourceLinks | undefined {
  const usable = (l: SiteLink) => Boolean(safeUrl(l.url));
  const entry = (link: SiteLink, project: Project | undefined): CatalogEntry => ({
    link,
    projectName: project?.name,
    projectId: project?.id,
  });
  const find = (kind: string): CatalogEntry | undefined => {
    const ordered = selected ? [selected, ...projects.filter((p) => p !== selected)] : projects;
    for (const project of ordered) {
      const link = project.links.find((l) => l.kind === kind && usable(l));
      if (link) return entry(link, project);
    }
    return undefined;
  };
  const companyCode = company.links.find((l) => l.kind === 'github' && usable(l));
  const code = companyCode ? entry(companyCode, undefined) : find('github');
  return code ? { code, paper: find('paper') } : undefined;
}
