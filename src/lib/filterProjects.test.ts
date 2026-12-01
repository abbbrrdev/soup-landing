import { describe, expect, it } from 'vitest';

import { normalizeProject } from '../data/normalize';
import type { Project } from '../data/types';

import { categoriesOf, filterProjects, hasActiveFilters, NO_FILTERS } from './filterProjects';

function project(id: string, status: string, extra: Record<string, unknown> = {}): Project {
  const p = normalizeProject({ id, name: id, status, ...extra });
  if (!p) throw new Error('invalid fixture');
  return p;
}

const projects = [
  project('soup-cli', 'released', {
    category: 'Developer tool',
    tags: ['LoRA'],
    summary: 'Teaches a model',
  }),
  project('cafe', 'beta', { name: 'Café Mesh', category: 'Research' }),
  project('old', 'archived', { category: 'Research' }),
  project('weird', 'sunset_2027'),
];

const ids = (list: Project[]) => list.map((p) => p.id);

describe('filterProjects', () => {
  it('returns every project when no filter is set', () => {
    expect(filterProjects(projects, NO_FILTERS)).toHaveLength(4);
    expect(hasActiveFilters(NO_FILTERS)).toBe(false);
  });

  it('matches all query words, case- and accent-insensitive, across fields', () => {
    expect(ids(filterProjects(projects, { ...NO_FILTERS, query: 'cafe' }))).toEqual(['cafe']);
    expect(ids(filterProjects(projects, { ...NO_FILTERS, query: 'lora  MODEL' }))).toEqual([
      'soup-cli',
    ]);
    expect(ids(filterProjects(projects, { ...NO_FILTERS, query: 'ready to use' }))).toEqual([
      'soup-cli',
    ]);
    expect(filterProjects(projects, { ...NO_FILTERS, query: 'nothing-like-this' })).toEqual([]);
  });

  it('filters by status, with unknown statuses under "other"', () => {
    expect(ids(filterProjects(projects, { ...NO_FILTERS, status: 'other' }))).toEqual(['weird']);
    expect(ids(filterProjects(projects, { ...NO_FILTERS, status: 'beta' }))).toEqual(['cafe']);
  });

  it('combines category with the other filters', () => {
    const f = { query: '', status: 'archived', category: 'Research' };
    expect(ids(filterProjects(projects, f))).toEqual(['old']);
    expect(hasActiveFilters(f)).toBe(true);
  });
});

describe('categoriesOf', () => {
  it('lists distinct categories, sorted', () => {
    expect(categoriesOf(projects)).toEqual(['Developer tool', 'Research']);
  });
});
