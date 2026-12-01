import type { Company, Project } from '../../data/types';

import { sentences } from './statement';

/** Facts for the footer and the status line. */

interface FooterFacts {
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
