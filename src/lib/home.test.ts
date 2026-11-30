import { describe, expect, it } from 'vitest';
import { normalizeProject } from '../data/normalize';
import type { Project } from '../data/types';
import { groupProjects } from './groupProjects';
import { mapEntries, ringPositions } from './projectMap';
import { presentStatuses, summarizeStatuses } from './status';

function project(id: string, status: string, extra: Record<string, unknown> = {}): Project {
  const p = normalizeProject({ id, name: id.toUpperCase(), status, ...extra });
  if (!p) throw new Error('invalid fixture');
  return p;
}

describe('summarizeStatuses', () => {
  it('counts every project, children included, and skips empty groups', () => {
    const projects = [
      project('a', 'released'),
      project('b', 'beta', { parent: 'a' }),
      project('c', 'beta'),
      project('d', 'in_development'),
    ];
    expect(summarizeStatuses(projects).map((p) => p.text)).toEqual([
      '4 projects',
      '1 available today',
      '2 in beta',
      '1 in development',
    ]);
  });

  it('folds unknown statuses into "other" and uses the singular', () => {
    expect(summarizeStatuses([project('x', 'sunset_2027')]).map((p) => p.text)).toEqual([
      '1 project',
      '1 other',
    ]);
  });
});

describe('presentStatuses', () => {
  it('lists known statuses in order, then unknown ones once each', () => {
    const projects = [project('a', 'weird'), project('b', 'beta'), project('c', 'weird')];
    expect(presentStatuses(projects)).toEqual(['beta', 'weird']);
  });
});

describe('groupProjects', () => {
  it('sorts featured first, then by name, inside each group', () => {
    const groups = groupProjects([
      project('zeta', 'beta'),
      project('alpha', 'beta'),
      project('mid', 'beta', { featured: true }),
      project('odd', 'experimental'),
    ]);
    expect(groups.map((g) => g.key)).toEqual(['beta', 'other']);
    expect(groups[0]?.projects.map((p) => p.id)).toEqual(['mid', 'alpha', 'zeta']);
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

  it('links dangling parents and cycles to the company without looping', () => {
    const entries = mapEntries([
      project('orphan', 'beta', { parent: 'missing' }),
      project('a', 'beta', { parent: 'b' }),
      project('b', 'beta', { parent: 'a' }),
    ]);
    expect(entries).toHaveLength(3);
    expect(entries.every((e) => e.parentId === undefined)).toBe(true);
  });
});

describe('ringPositions', () => {
  it('keeps every point inside the box', () => {
    for (let n = 1; n <= 8; n += 1) {
      for (const { x, y } of ringPositions(n)) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(100);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(100);
      }
    }
  });
});
