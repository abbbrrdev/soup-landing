import type { Project } from '../data/types';
import { isKnownStatus, statusLabel, statusMeaning } from './status';

export interface ProjectFilters {
  query: string;
  /** A known status, 'other', or '' for all. */
  status: string;
  /** A category value, or '' for all. */
  category: string;
}

export const NO_FILTERS: ProjectFilters = { query: '', status: '', category: '' };

export function hasActiveFilters(filters: ProjectFilters): boolean {
  return filters.query.trim() !== '' || filters.status !== '' || filters.category !== '';
}

/** Lowercased, accent-insensitive, single-spaced — so "cafe" finds "Café". */
function fold(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Every bit of text a visitor could reasonably search a project by. */
function searchText(project: Project): string {
  return fold(
    [
      project.name,
      project.tagline,
      project.summary,
      project.audience,
      project.category,
      project.statusNote,
      statusLabel(project.status),
      statusMeaning(project.status),
      ...project.tags,
    ]
      .filter(Boolean)
      .join(' '),
  );
}

export function statusKey(project: Project): string {
  return isKnownStatus(project.status) ? project.status : 'other';
}

/** All words of the query must appear somewhere in the project's text (any order). */
export function filterProjects(projects: readonly Project[], filters: ProjectFilters): Project[] {
  const words = fold(filters.query).split(' ').filter(Boolean);
  return projects.filter((project) => {
    if (filters.status && statusKey(project) !== filters.status) return false;
    if (filters.category && project.category !== filters.category) return false;
    if (words.length === 0) return true;
    const text = searchText(project);
    return words.every((word) => text.includes(word));
  });
}

/** Distinct categories, sorted, for the category filter. */
export function categoriesOf(projects: readonly Project[]): string[] {
  const set = new Set<string>();
  for (const p of projects) if (p.category) set.add(p.category);
  return [...set].sort((a, b) => a.localeCompare(b));
}
