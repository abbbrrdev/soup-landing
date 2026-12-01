import type { Project } from '../data/types';

import { isKnownStatus, STATUS_ORDER, statusMeta } from './status';

export interface ProjectGroup {
  key: string;
  label: string;
  projects: Project[];
}

/** DOM id of a status group section on the home page (e.g. `status-beta`). */
export function groupAnchorId(key: string): string {
  return `status-${key}`;
}

/** Inside a group: featured first, then by name. */
function byFeaturedThenName(a: Project, b: Project): number {
  if (a.featured !== b.featured) return a.featured ? -1 : 1;
  return a.name.localeCompare(b.name);
}

/** Groups by the four known statuses, in that order; anything else lands in one trailing "Other" group. */
export function groupProjects(projects: readonly Project[]): ProjectGroup[] {
  const groups: ProjectGroup[] = STATUS_ORDER.map((status) => ({
    key: status,
    label: statusMeta(status)?.group ?? status,
    projects: projects.filter((p) => p.status === status),
  }));

  const other = projects.filter((p) => !isKnownStatus(p.status));
  if (other.length > 0) {
    groups.push({ key: 'other', label: 'Other', projects: other });
  }

  return groups
    .filter((g) => g.projects.length > 0)
    .map((g) => ({ ...g, projects: [...g.projects].sort(byFeaturedThenName) }));
}

/** Projects in the order the home page shows them (group by group); used for prev/next. */
export function homeOrder(projects: readonly Project[]): Project[] {
  return groupProjects(projects).flatMap((g) => g.projects);
}
