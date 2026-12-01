import type { Project } from '../../data/types';

/** The "Built around" ribbon: the projects' tags, most shared first. */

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
