import type { Company, Feature, Highlight, Project, Site, SiteLink } from './types';

/** Treats missing, null, "" and [] the same way: "the field is not there". */
function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/**
 * The install command: a string, or (other data sets) a list of commands run
 * one after another — kept as one string, one command per line.
 */
function commands(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    const lines = value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
    return lines.length > 0 ? lines.join('\n') : undefined;
  }
  return str(value);
}

function bool(value: unknown): boolean {
  return value === true;
}

function paragraphs(value: unknown): string[] | undefined {
  const text = str(value);
  if (!text) return undefined;
  const parts = text
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  return parts.length > 0 ? parts : undefined;
}

function dedupeTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of value) {
    const tag = str(entry);
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
  }
  return out;
}

function links(value: unknown): SiteLink[] {
  if (!Array.isArray(value)) return [];
  const out: SiteLink[] = [];
  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) continue;
    const record = entry as Record<string, unknown>;
    const url = str(record.url);
    if (!url) continue;
    const kind = str(record.kind) ?? 'other';
    out.push({ kind, label: str(record.label), url });
  }
  return out;
}

function highlights(value: unknown): Highlight[] {
  if (!Array.isArray(value)) return [];
  const out: Highlight[] = [];
  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) continue;
    const record = entry as Record<string, unknown>;
    const highlightValue = str(record.value);
    if (!highlightValue) continue;
    out.push({ value: highlightValue, label: str(record.label) });
  }
  return out;
}

function features(value: unknown): Feature[] {
  if (!Array.isArray(value)) return [];
  const out: Feature[] = [];
  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) continue;
    const record = entry as Record<string, unknown>;
    const title = str(record.title);
    if (!title) continue;
    out.push({ title, text: str(record.text) });
  }
  return out;
}

/** id must be present; everything else in the record is optional, by contract. */
const ID_PATTERN = /^[a-z0-9-]+$/;

export function normalizeCompany(raw: unknown): Company {
  const record = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const contact =
    typeof record.contact === 'object' && record.contact !== null
      ? (record.contact as Record<string, unknown>)
      : {};
  return {
    name: str(record.name) ?? 'Unnamed company',
    tagline: str(record.tagline),
    about: paragraphs(record.about),
    contactEmail: str(contact.email),
    links: links(record.links),
  };
}

export function normalizeProject(raw: unknown): Project | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const record = raw as Record<string, unknown>;
  const id = str(record.id);
  const name = str(record.name);
  const status = str(record.status);
  if (!id || !ID_PATTERN.test(id) || !name || !status) return undefined;

  const parentRaw = str(record.parent);
  const parent = parentRaw && parentRaw !== id ? parentRaw : undefined;

  return {
    id,
    name,
    tagline: str(record.tagline),
    summary: str(record.summary),
    description: paragraphs(record.description),
    audience: str(record.audience),
    status,
    statusNote: str(record.status_note),
    category: str(record.category),
    tags: dedupeTags(record.tags),
    license: str(record.license),
    install: commands(record.install),
    links: links(record.links),
    highlights: highlights(record.highlights),
    features: features(record.features),
    image: str(record.image),
    parent,
    featured: bool(record.featured),
    updated: str(record.updated),
  };
}

export function normalizeSite(raw: unknown): Site {
  const record = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const rawProjects = Array.isArray(record.projects) ? record.projects : [];
  const seenIds = new Set<string>();
  const projects: Project[] = [];
  rawProjects.forEach((entry) => {
    const project = normalizeProject(entry);
    if (!project || seenIds.has(project.id)) return;
    seenIds.add(project.id);
    projects.push(project);
  });
  return {
    company: normalizeCompany(record.company),
    projects: sortProjects(projects),
  };
}

const STATUS_ORDER: Record<string, number> = {
  released: 0,
  beta: 1,
  in_development: 2,
  archived: 3,
};

function statusRank(status: string): number {
  return STATUS_ORDER[status] ?? 4;
}

function sortProjects(projects: Project[]): Project[] {
  return [...projects].sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    const statusDiff = statusRank(a.status) - statusRank(b.status);
    if (statusDiff !== 0) return statusDiff;
    return a.name.localeCompare(b.name);
  });
}

export function findProjectById(projects: Project[], id: string): Project | undefined {
  return projects.find((p) => p.id === id);
}

/** Parent lookup: a dangling or self-referencing parent id resolves to undefined. */
export function findParent(projects: Project[], project: Project): Project | undefined {
  if (!project.parent) return undefined;
  return projects.find((p) => p.id === project.parent);
}

/** Children: every project whose parent points at this one. Not recursive, so cycles are harmless. */
export function findChildren(projects: Project[], project: Project): Project[] {
  return projects.filter((p) => p.parent === project.id);
}
