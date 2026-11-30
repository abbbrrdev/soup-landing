import type { SiteLink } from '../data/types';

const KIND_LABELS: Record<string, string> = {
  site: 'Site',
  docs: 'Docs',
  github: 'GitHub',
  download: 'Download',
  paper: 'Paper',
  video: 'Video',
  community: 'Community',
  social: 'Social',
};

/** Interface word for a link kind (also the text of a link without a label); unknown kinds are plain links. */
export function kindLabel(kind: string): string {
  return KIND_LABELS[kind] ?? 'Link';
}

export interface LinkGroup {
  /** Interface label of the kind, e.g. "Docs"; unknown kinds share "Link". */
  label: string;
  links: SiteLink[];
}

/** Links grouped by kind label, in order of first appearance. */
export function groupLinksByKind(links: readonly SiteLink[]): LinkGroup[] {
  const groups = new Map<string, SiteLink[]>();
  for (const link of links) {
    const label = kindLabel(link.kind);
    groups.set(label, [...(groups.get(label) ?? []), link]);
  }
  return [...groups].map(([label, list]) => ({ label, links: list }));
}
