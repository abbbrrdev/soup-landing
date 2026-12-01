import type { Company, Project, SiteLink } from '../../data/types';

/** Every link of the company and its projects, in columns by what they are for (Get started, Read, Code…). */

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

const CATALOG_TITLES: Record<CatalogKey, string> = {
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

function catalogKey(kind: string): CatalogKey {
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
