import type { Project } from '../../data/types';

/** Which projects each home section shows. Everything shown comes from the data; this only decides where. */

/** The project the map shows first: first featured, else first released, else the first one. */
export function defaultMapProject(projects: readonly Project[]): Project | undefined {
  return (
    projects.find((p) => p.featured) ?? projects.find((p) => p.status === 'released') ?? projects[0]
  );
}

/** At most this many chapters; with more projects only featured ones get a chapter. */
const MAX_CHAPTERS = 6;

/**
 * Projects (already in home order) that get a chapter: every one when there
 * are at most six, otherwise the featured ones, at most six.
 */
export function chapterProjects(projects: readonly Project[]): Project[] {
  if (projects.length <= MAX_CHAPTERS) return [...projects];
  return projects.filter((p) => p.featured).slice(0, MAX_CHAPTERS);
}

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
