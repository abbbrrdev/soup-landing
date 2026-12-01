import type { Company, Project, SiteLink } from '../../data/types';
import { safeUrl } from '../safeUrl';

import type { CatalogEntry } from './linkCatalog';

/** A project's docs and source links, picked from its links by kind. */

interface DocsLink {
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

interface SourceLinks {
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
