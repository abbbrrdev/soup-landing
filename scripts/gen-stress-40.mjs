#!/usr/bin/env node
/**
 * Writes site.synthetic40.json: 40 generated projects (every status, long
 * names, missing fields) to check the layout at the largest supported size.
 */
import { writeFileSync } from 'node:fs';

const STATUSES = ['released', 'beta', 'in_development', 'archived', 'experimental'];
const CATEGORIES = ['Developer tool', 'Research', 'Security', 'Desktop app', 'Infra'];

function project(i) {
  const status = STATUSES[i % STATUSES.length];
  return {
    id: `synthetic-project-${i}`,
    name: `Synthetic Project ${i}`,
    tagline: `A generated project used to test forty entries, number ${i}.`,
    summary: `This is project number ${i} in a synthetic set of forty, used to check that the layout holds at scale: grouping, the hero ring field, and the compact project grid.`,
    status,
    status_note: status === 'released' ? `Version 1.${i}.0` : undefined,
    category: CATEGORIES[i % CATEGORIES.length],
    tags: ['synthetic', `tag-${i % 5}`],
    audience: 'People testing a frontend with forty synthetic projects.',
    highlights: i % 3 === 0 ? [{ value: String(i * 7), label: 'synthetic units' }] : [],
    featured: i % 11 === 0,
    updated: '2026-11-01',
    parent: i % 9 === 0 && i > 0 ? `synthetic-project-${i - 1}` : null,
  };
}

const site = {
  schema: 1,
  company: {
    // 40 characters: the longest company name the layout supports.
    name: 'Synthetic Fortytest Holding Company Ltd.',
    tagline: 'A generated company with forty generated projects.',
    about:
      'This company only exists to test layout at scale.\n\nAll forty projects below are generated, not real.',
    contact: { email: 'test@example.com' },
    links: [{ kind: 'github', label: 'GitHub', url: 'https://example.com/synthetic' }],
  },
  projects: Array.from({ length: 40 }, (_, i) => project(i)),
};

writeFileSync(new URL('../site.synthetic40.json', import.meta.url), JSON.stringify(site, null, 2));
console.log('Wrote site.synthetic40.json with', site.projects.length, 'projects.');
