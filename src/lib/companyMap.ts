import type { Project } from '../data/types';

interface MapEntry {
  project: Project;
  /** Id of the parent this node is drawn connected to; undefined = connected to the company. */
  parentId: string | undefined;
}

/**
 * Order for the "company in the middle, projects around it" map.
 *
 * A project hangs off its parent only when the parent exists and is itself a
 * top-level project (one level deep, no recursion — so parent cycles and
 * chains can never loop). Everything else hangs off the company. Children are
 * placed right after their parent, so on the ring they sit next to it.
 */
export function mapEntries(projects: readonly Project[]): MapEntry[] {
  const byId = new Map(projects.map((p) => [p.id, p]));
  const isTopLevel = (p: Project) => !p.parent || !byId.has(p.parent) || p.parent === p.id;
  const parentOf = (p: Project): string | undefined => {
    const parent = p.parent && p.parent !== p.id ? byId.get(p.parent) : undefined;
    return parent && isTopLevel(parent) ? parent.id : undefined;
  };

  const roots = projects.filter((p) => parentOf(p) === undefined);
  const entries: MapEntry[] = [];
  for (const root of roots) {
    entries.push({ project: root, parentId: undefined });
    for (const child of projects) {
      if (parentOf(child) === root.id) entries.push({ project: child, parentId: root.id });
    }
  }
  return entries;
}
