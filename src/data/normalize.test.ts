import { describe, expect, it } from 'vitest';

import {
  findChildren,
  findParent,
  findProjectById,
  normalizeProject,
  normalizeSite,
} from './normalize';

describe('normalizeProject', () => {
  it('requires id, name and status; drops the project otherwise', () => {
    expect(normalizeProject({ id: 'a', name: 'A' })).toBeUndefined();
    expect(normalizeProject({ name: 'A', status: 'beta' })).toBeUndefined();
    expect(normalizeProject(null)).toBeUndefined();
    expect(normalizeProject('not an object')).toBeUndefined();
  });

  it('rejects an id with characters outside a-z0-9-', () => {
    expect(normalizeProject({ id: 'Bad_ID!', name: 'A', status: 'beta' })).toBeUndefined();
  });

  it('treats missing, null, "" and [] the same way: field absent', () => {
    const missing = normalizeProject({ id: 'a', name: 'A', status: 'beta' });
    const nulled = normalizeProject({
      id: 'a',
      name: 'A',
      status: 'beta',
      tagline: null,
      tags: null,
      links: null,
      highlights: null,
    });
    const empty = normalizeProject({
      id: 'a',
      name: 'A',
      status: 'beta',
      tagline: '',
      tags: [],
      links: [],
      highlights: [],
    });
    for (const project of [missing, nulled, empty]) {
      expect(project?.tagline).toBeUndefined();
      expect(project?.tags).toEqual([]);
      expect(project?.links).toEqual([]);
      expect(project?.highlights).toEqual([]);
    }
  });

  it('keeps an unknown status as given', () => {
    const project = normalizeProject({ id: 'a', name: 'A', status: 'sunset_2027' });
    expect(project?.status).toBe('sunset_2027');
  });

  it('dedupes tags while keeping first-seen order', () => {
    const project = normalizeProject({
      id: 'a',
      name: 'A',
      status: 'beta',
      tags: ['x', 'y', 'x', 'z', 'y'],
    });
    expect(project?.tags).toEqual(['x', 'y', 'z']);
  });

  it('splits description/about-like text on blank lines', () => {
    const project = normalizeProject({
      id: 'a',
      name: 'A',
      status: 'beta',
      description: 'First.\n\nSecond.\n\n\nThird.',
    });
    expect(project?.description).toEqual(['First.', 'Second.', 'Third.']);
  });

  it('drops a parent pointing at itself', () => {
    const project = normalizeProject({ id: 'a', name: 'A', status: 'beta', parent: 'a' });
    expect(project?.parent).toBeUndefined();
  });

  it('keeps a dangling parent id as data; resolution happens separately', () => {
    const project = normalizeProject({
      id: 'a',
      name: 'A',
      status: 'beta',
      parent: 'does-not-exist',
    });
    expect(project?.parent).toBe('does-not-exist');
  });
});

describe('normalizeSite', () => {
  it('ignores malformed entries and duplicate ids without throwing', () => {
    const site = normalizeSite({
      company: { name: 'Acme' },
      projects: [
        { id: 'a', name: 'A', status: 'beta' },
        { id: 'a', name: 'A again', status: 'beta' },
        null,
        'garbage',
        { name: 'no id', status: 'beta' },
      ],
    });
    expect(site.projects).toHaveLength(1);
    expect(site.projects[0]?.id).toBe('a');
  });

  it('falls back to empty company/projects on a completely broken shape', () => {
    expect(() => normalizeSite(null)).not.toThrow();
    expect(() => normalizeSite('garbage')).not.toThrow();
    expect(() => normalizeSite(42)).not.toThrow();
    const site = normalizeSite(null);
    expect(site.projects).toEqual([]);
  });

  it('sorts featured first, then by status, then by name', () => {
    const site = normalizeSite({
      company: { name: 'Acme' },
      projects: [
        { id: 'z-archived', name: 'Z', status: 'archived' },
        { id: 'b-beta', name: 'B', status: 'beta' },
        { id: 'a-released-featured', name: 'A', status: 'released', featured: true },
        { id: 'c-released', name: 'C', status: 'released' },
        { id: 'weird', name: 'Weird', status: 'totally_unknown' },
      ],
    });
    expect(site.projects.map((p) => p.id)).toEqual([
      'a-released-featured',
      'c-released',
      'b-beta',
      'z-archived',
      'weird',
    ]);
  });
});

describe('findProjectById', () => {
  const site = normalizeSite({
    company: { name: 'Acme' },
    projects: [{ id: 'soup-cli', name: 'Soup CLI', status: 'released' }],
  });

  it('finds an existing project by id', () => {
    expect(findProjectById(site.projects, 'soup-cli')?.name).toBe('Soup CLI');
  });

  it('returns undefined for an id that does not exist', () => {
    expect(findProjectById(site.projects, 'does-not-exist')).toBeUndefined();
  });
});

describe('findParent / findChildren', () => {
  const site = normalizeSite({
    company: { name: 'Acme' },
    projects: [
      { id: 'parent', name: 'Parent', status: 'released' },
      { id: 'child-1', name: 'Child 1', status: 'beta', parent: 'parent' },
      { id: 'child-2', name: 'Child 2', status: 'beta', parent: 'parent' },
      { id: 'orphan', name: 'Orphan', status: 'beta', parent: 'no-such-id' },
    ],
  });

  it('resolves an existing parent', () => {
    const child = site.projects.find((p) => p.id === 'child-1')!;
    expect(findParent(site.projects, child)?.id).toBe('parent');
  });

  it('resolves a dangling parent id to undefined', () => {
    const orphan = site.projects.find((p) => p.id === 'orphan')!;
    expect(findParent(site.projects, orphan)).toBeUndefined();
  });

  it('finds all children of a project', () => {
    const parent = site.projects.find((p) => p.id === 'parent')!;
    const children = findChildren(site.projects, parent)
      .map((p) => p.id)
      .sort();
    expect(children).toEqual(['child-1', 'child-2']);
  });

  it('does not recurse and stays safe on a two-node parent cycle', () => {
    const cyclic = normalizeSite({
      company: { name: 'Acme' },
      projects: [
        { id: 'a', name: 'A', status: 'beta', parent: 'b' },
        { id: 'b', name: 'B', status: 'beta', parent: 'a' },
      ],
    });
    const a = cyclic.projects.find((p) => p.id === 'a')!;
    const b = cyclic.projects.find((p) => p.id === 'b')!;
    expect(findParent(cyclic.projects, a)?.id).toBe('b');
    expect(findParent(cyclic.projects, b)?.id).toBe('a');
    expect(findChildren(cyclic.projects, a).map((p) => p.id)).toEqual(['b']);
    expect(findChildren(cyclic.projects, b).map((p) => p.id)).toEqual(['a']);
  });
});

describe('install', () => {
  it('accepts a list of commands as one command per line', () => {
    const p = normalizeProject({
      id: 'a',
      name: 'A',
      status: 'beta',
      install: ['npm i a', '', 3, 'a init'],
    });
    expect(p?.install).toBe('npm i a\na init');
  });

  it('treats an empty list as no install', () => {
    expect(
      normalizeProject({ id: 'a', name: 'A', status: 'beta', install: [] })?.install,
    ).toBeUndefined();
  });
});
