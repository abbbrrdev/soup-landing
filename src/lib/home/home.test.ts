import { describe, expect, it } from 'vitest';

import { normalizeCompany, normalizeProject } from '../../data/normalize';
import type { Project } from '../../data/types';
import { mapEntries, ringPositions } from '../companyMap';

import { hasAbout } from './about';
import { companySlug, footerFacts } from './footer';
import { catalogColumns, linkCaption, projectLinkColumns } from './linkCatalog';
import { chapterProjects, ctaProject, defaultMapProject, installProjects } from './picks';
import { docsLink, sourceLinks } from './projectLinks';
import { sentences, statementParts } from './statement';
import { tagRibbon } from './tagRibbon';

function project(id: string, status: string, extra: Record<string, unknown> = {}): Project {
  const p = normalizeProject({ id, name: id.toUpperCase(), status, ...extra });
  if (!p) throw new Error('invalid fixture');
  return p;
}

describe('hasAbout', () => {
  it('is false with only a name, empty strings, an empty contact or no links', () => {
    expect(hasAbout(normalizeCompany({ name: 'Solo' }))).toBe(false);
    expect(
      hasAbout(normalizeCompany({ name: 'Solo', about: '', contact: {}, links: [], tagline: '' })),
    ).toBe(false);
  });

  it('is true with any one of about, email or a usable link', () => {
    expect(hasAbout(normalizeCompany({ name: 'A', about: 'We make boats.' }))).toBe(true);
    expect(hasAbout(normalizeCompany({ name: 'A', contact: { email: 'a@b.example' } }))).toBe(true);
    expect(
      hasAbout(
        normalizeCompany({ name: 'A', links: [{ kind: 'site', url: 'https://a.example' }] }),
      ),
    ).toBe(true);
  });
});

describe('statementParts', () => {
  it('puts the name and the first tagline sentence in dark, the rest in grey', () => {
    const parts = statementParts(
      normalizeCompany({ name: 'Acme', tagline: 'We build boats. Small and quiet ones.' }),
    );
    expect(`${parts.lead} ${parts.marked}`).toBe('Acme — We build boats.');
    expect(parts.marked).toBe('We build boats.');
    expect(parts.rest).toBe('Small and quiet ones.');
  });

  it('uses the first sentence of about when the tagline is one sentence', () => {
    const parts = statementParts(
      normalizeCompany({ name: 'Acme', tagline: 'Boats', about: 'Since 1990. Family run.' }),
    );
    expect(parts.rest).toBe('Since 1990.');
    expect(parts.marked).toBe('Boats');
    expect(parts.lead).toBe('Acme —');
  });

  it('drops a grey part longer than 140 characters instead of cutting it', () => {
    const long = `${'word '.repeat(40).trim()}.`;
    const parts = statementParts(normalizeCompany({ name: 'Acme', tagline: 'Boats', about: long }));
    expect(parts.rest).toBe('');
  });

  it('works with only a name', () => {
    expect(statementParts(normalizeCompany({ name: 'Acme' }))).toEqual({
      lead: '',
      marked: 'Acme',
      rest: '',
    });
  });

  it('splits sentences in any script', () => {
    expect(sentences('こんにちは。 世界！ ok')).toEqual(['こんにちは。', '世界！', 'ok']);
  });
});

describe('defaultMapProject', () => {
  it('prefers featured, then released, then the first', () => {
    expect(
      defaultMapProject([project('a', 'beta'), project('b', 'beta', { featured: true })])?.id,
    ).toBe('b');
    expect(defaultMapProject([project('a', 'beta'), project('b', 'released')])?.id).toBe('b');
    expect(defaultMapProject([project('a', 'weird')])?.id).toBe('a');
    expect(defaultMapProject([])).toBeUndefined();
  });
});

describe('chapterProjects', () => {
  it('gives every project a chapter when there are at most six', () => {
    const list = ['a', 'b', 'c'].map((id) => project(id, 'beta'));
    expect(chapterProjects(list).map((p) => p.id)).toEqual(['a', 'b', 'c']);
  });

  it('keeps only featured ones, at most six, when there are more', () => {
    const list = Array.from({ length: 10 }, (_, i) =>
      project(`p${i}`, 'beta', { featured: i % 2 === 0 }),
    );
    expect(chapterProjects(list).map((p) => p.id)).toEqual(['p0', 'p2', 'p4', 'p6', 'p8']);
    const many = Array.from({ length: 40 }, (_, i) => project(`q${i}`, 'beta', { featured: true }));
    expect(chapterProjects(many)).toHaveLength(6);
  });
});

describe('catalogColumns', () => {
  it('sorts company and project links into columns by kind and drops empty ones', () => {
    const company = normalizeCompany({
      name: 'Acme',
      links: [{ kind: 'site', url: 'https://acme.test' }],
    });
    const columns = catalogColumns(company, [
      project('a', 'beta', {
        links: [
          { kind: 'github', url: 'https://g.test/a' },
          { kind: 'download', url: 'https://d.test/a' },
          { kind: 'rss', url: 'https://r.test/a' },
        ],
      }),
    ]);
    expect(columns.map((c) => [c.key, c.entries.length])).toEqual([
      ['start', 2],
      ['code', 1],
      ['other', 1],
    ]);
    expect(columns[0]?.entries[0]?.projectName).toBeUndefined();
    expect(columns[0]?.entries[1]?.projectName).toBe('A');
  });

  it('is empty when nobody has links', () => {
    expect(catalogColumns(normalizeCompany({ name: 'Acme' }), [project('a', 'beta')])).toEqual([]);
  });
});

describe('projectLinkColumns', () => {
  it("groups one project's links without repeating its name", () => {
    const columns = projectLinkColumns(
      project('a', 'beta', { links: [{ kind: 'docs', url: 'https://d.test' }] }),
    );
    expect(columns.map((c) => c.key)).toEqual(['read']);
    expect(columns[0]?.entries[0]?.projectName).toBeUndefined();
  });
});

describe('ctaProject', () => {
  it('prefers a released project with install, then a beta one', () => {
    const list = [
      project('b', 'beta', { install: 'npm i b' }),
      project('r', 'released'),
      project('r2', 'released', { install: 'npm i r2' }),
    ];
    expect(ctaProject(list)?.id).toBe('r2');
    expect(ctaProject(list.slice(0, 2))?.id).toBe('b');
    expect(ctaProject([project('d', 'in_development', { install: 'x' })])).toBeUndefined();
  });
});

describe('mapEntries', () => {
  it('places a child right after its parent and links it to the parent', () => {
    const entries = mapEntries([
      project('child', 'beta', { parent: 'root' }),
      project('root', 'released'),
      project('other', 'beta'),
    ]);
    expect(entries.map((e) => [e.project.id, e.parentId])).toEqual([
      ['root', undefined],
      ['child', 'root'],
      ['other', undefined],
    ]);
  });

  it('links dangling parents, self-parents and cycles to the company without looping', () => {
    const entries = mapEntries([
      project('orphan', 'beta', { parent: 'missing' }),
      project('self', 'beta', { parent: 'self' }),
      project('a', 'beta', { parent: 'b' }),
      project('b', 'beta', { parent: 'a' }),
    ]);
    expect(entries).toHaveLength(4);
    expect(entries.every((e) => e.parentId === undefined)).toBe(true);
  });
});

describe('ringPositions', () => {
  it('keeps every point inside the box', () => {
    for (const n of [1, 2, 5, 8]) {
      for (const p of ringPositions(n)) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(100);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(100);
      }
    }
    expect(ringPositions(0)).toEqual([]);
  });
});

describe('catalog extras', () => {
  it('adds a Write column with the contact address', () => {
    const columns = catalogColumns(
      normalizeCompany({ name: 'Acme', contact: { email: 'hi@acme.test' } }),
      [],
    );
    expect(columns.map((c) => c.key)).toEqual(['write']);
    expect(columns[0]?.entries[0]?.link.url).toBe('mailto:hi@acme.test');
  });

  it('captions a link with its project, else its domain', () => {
    const link = { kind: 'docs', label: undefined, url: 'https://www.docs.acme.test/x' };
    expect(linkCaption({ link, projectName: 'P', projectId: 'p' })).toBe('P');
    expect(linkCaption({ link, projectName: undefined, projectId: undefined })).toBe(
      'docs.acme.test',
    );
    expect(
      linkCaption({
        link: { ...link, url: 'javascript:alert(1)' },
        projectName: undefined,
        projectId: undefined,
      }),
    ).toBeUndefined();
  });
});

describe('tagRibbon', () => {
  it('dedupes case-insensitively, orders by use and picks the usual status', () => {
    const ribbon = tagRibbon([
      project('a', 'beta', { tags: ['CLI', 'ai'] }),
      project('b', 'released', { tags: ['cli', 'Edge'] }),
      project('c', 'released', { tags: ['Cli'] }),
    ]);
    expect(ribbon).toEqual([
      { tag: 'CLI', status: 'released' },
      { tag: 'ai', status: 'beta' },
      { tag: 'Edge', status: 'released' },
    ]);
    expect(tagRibbon([project('a', 'beta')])).toEqual([]);
  });
});

describe('installProjects', () => {
  it('keeps projects with an install command, in order', () => {
    const list = [
      project('a', 'beta', { install: 'x' }),
      project('b', 'beta'),
      project('c', 'beta', { install: ['y', 'z'] }),
    ];
    expect(installProjects(list).map((p) => p.id)).toEqual(['a', 'c']);
  });
});

describe('footerFacts', () => {
  it('takes the newest year, the first about sentence and a shared license', () => {
    const facts = footerFacts(
      normalizeCompany({ name: 'Acme', about: 'We make boats. Since 1990.' }),
      [
        project('a', 'beta', { updated: '2025-03-01', license: 'MIT' }),
        project('b', 'beta', { updated: '2026-01-02', license: 'MIT' }),
      ],
    );
    expect(facts).toEqual({ about: 'We make boats.', year: 2026, license: 'MIT' });
  });

  it('falls back to the current year and drops mixed licenses', () => {
    const facts = footerFacts(
      normalizeCompany({ name: 'Acme' }),
      [project('a', 'beta', { license: 'MIT' }), project('b', 'beta')],
      new Date('2030-06-01'),
    );
    expect(facts).toEqual({ about: undefined, year: 2030, license: undefined });
  });

  it('slugs the company name', () => {
    expect(companySlug('  Acme  Labs ')).toBe('acme-labs');
  });
});

describe('docsLink', () => {
  it('prefers a safe docs link, then a site link', () => {
    const links = [
      { kind: 'docs', url: 'javascript:alert(1)' },
      { kind: 'site', url: 'https://acme.test' },
      { kind: 'docs', url: 'https://docs.acme.test' },
    ];
    expect(docsLink(project('a', 'beta', { links }))).toEqual({
      href: 'https://docs.acme.test/',
      text: 'Read the docs',
    });
    expect(docsLink(project('a', 'beta', { links: links.slice(0, 2) }))?.text).toBe(
      'Open the site',
    );
    expect(docsLink(project('a', 'beta'))).toBeUndefined();
  });
});

describe('sourceLinks', () => {
  const gh = (url: string) => ({ kind: 'github', url });
  it('prefers the company code link, then the picked project, and adds a paper', () => {
    const a = project('a', 'beta', { links: [gh('https://g.test/a')] });
    const b = project('b', 'beta', {
      links: [gh('https://g.test/b'), { kind: 'paper', url: 'https://p.test/b' }],
    });
    const company = normalizeCompany({ name: 'Acme', links: [gh('https://g.test/acme')] });
    expect(sourceLinks(company, [a, b], a)?.code.link.url).toBe('https://g.test/acme');
    const plain = normalizeCompany({ name: 'Acme' });
    const picked = sourceLinks(plain, [a, b], b);
    expect(picked?.code.projectName).toBe('B');
    expect(picked?.paper?.link.url).toBe('https://p.test/b');
    expect(sourceLinks(plain, [project('c', 'beta')], undefined)).toBeUndefined();
  });
});
