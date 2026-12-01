import { describe, expect, it } from 'vitest';
import { normalizeCompany, normalizeProject } from '../data/normalize';
import type { Project } from '../data/types';
import { mapEntries, ringPositions } from './companyMap';
import {
  catalogColumns,
  chapterProjects,
  ctaProject,
  defaultMapProject,
  projectLinkColumns,
  sentences,
  statementParts,
} from './homeModel';

function project(id: string, status: string, extra: Record<string, unknown> = {}): Project {
  const p = normalizeProject({ id, name: id.toUpperCase(), status, ...extra });
  if (!p) throw new Error('invalid fixture');
  return p;
}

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

describe('scrambleFrame', () => {
  it('settles from the left, keeps spaces and ends with the text', async () => {
    const { scrambleFrame } = await import('./fx/scramble');
    const zero = () => 0;
    expect(scrambleFrame('AB CD', 1)).toBe('AB CD');
    expect(scrambleFrame('AB CD', 0, zero)).toBe('AA AA');
    expect(scrambleFrame('AB CD', 0.4, zero)).toBe('AB AA');
  });
});
