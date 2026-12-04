import { describe, expect, it } from 'vitest';

import { normalizeProject } from '../data/normalize';
import type { Project } from '../data/types';

import {
  assignGlyphs,
  glyphCells,
  glyphIndex,
  GLYPHS,
  installParts,
  oneLiner,
  panelBody,
  panelChain,
  stackEntries,
  stackWindow,
} from './explorer';

function project(id: string, extra: Record<string, unknown> = {}): Project {
  const p = normalizeProject({ id, name: id.toUpperCase(), status: 'beta', ...extra });
  if (!p) throw new Error('invalid fixture');
  return p;
}

describe('glyphs', () => {
  it('are all 7×7 and not empty', () => {
    expect(GLYPHS.length).toBeGreaterThanOrEqual(8);
    for (const [i, rows] of GLYPHS.entries()) {
      expect(rows).toHaveLength(7);
      for (const row of rows) expect(row).toMatch(/^[.#]{7}$/);
      expect(glyphCells(i).length).toBeGreaterThan(4);
    }
  });

  it('are picked by id: always the same, in range, well spread', () => {
    expect(glyphIndex('soup-cli')).toBe(glyphIndex('soup-cli'));
    const ids = Array.from({ length: 40 }, (_, i) => `project-${i + 1}`);
    const picked = ids.map((id) => glyphIndex(id));
    for (const g of picked) {
      expect(g).toBeGreaterThanOrEqual(0);
      expect(g).toBeLessThan(GLYPHS.length);
    }
    expect(new Set(picked).size).toBeGreaterThanOrEqual(7);
    expect(glyphIndex('')).toBeLessThan(GLYPHS.length);
    expect(glyphIndex('مشروع')).toBeLessThan(GLYPHS.length);
  });
});

describe('assignGlyphs', () => {
  it('gives every project its own glyph while there are enough, same ids → same glyphs', () => {
    const ids = Array.from({ length: 10 }, (_, i) => `p${i}`);
    const a = assignGlyphs(ids);
    expect(new Set(a.values()).size).toBe(10);
    expect([...assignGlyphs(ids).entries()]).toEqual([...a.entries()]);
    expect(a.get('p0')).toBe(glyphIndex('p0'));
  });

  it('reuses glyphs only past the set size', () => {
    const ids = Array.from({ length: 40 }, (_, i) => `x${i}`);
    const a = assignGlyphs(ids);
    expect(a.size).toBe(40);
    for (const g of a.values()) expect(g).toBeLessThan(GLYPHS.length);
  });
});

describe('stackEntries', () => {
  it('keeps the catalogue order and puts a child right on top of its parent', () => {
    const entries = stackEntries([
      project('root'),
      project('other'),
      project('child', { parent: 'root' }),
    ]);
    expect(entries.map((e) => [e.project.id, e.parent?.id, e.onNext])).toEqual([
      ['child', 'root', true],
      ['root', undefined, false],
      ['other', undefined, false],
    ]);
  });

  it('never loops on broken parents', () => {
    const entries = stackEntries([
      project('a', { parent: 'b' }),
      project('b', { parent: 'a' }),
      project('self', { parent: 'self' }),
      project('orphan', { parent: 'missing' }),
    ]);
    expect(entries).toHaveLength(4);
    expect(entries.every((e) => e.parent === undefined)).toBe(true);
  });
});

describe('oneLiner', () => {
  it('is the tagline, else the first sentence of the summary', () => {
    expect(oneLiner(project('a', { tagline: 'Tag.', summary: 'Sum. More.' }))).toBe('Tag.');
    expect(oneLiner(project('a', { summary: 'First one. Second one.' }))).toBe('First one.');
    expect(oneLiner(project('a', { summary: 'v1.2 ships soon' }))).toBe('v1.2 ships soon');
    expect(oneLiner(project('a'))).toBeUndefined();
  });
});

describe('panelBody', () => {
  const highlights = [1, 2, 3, 4].map((n) => ({ value: `${n}`, label: `L${n}` }));
  const features = [1, 2, 3, 4].map((n) => ({ title: `F${n}`, text: `T${n}` }));

  it('prefers key numbers, at most three', () => {
    const body = panelBody(project('a', { highlights, features, summary: 'S' }));
    expect(body?.kind).toBe('numbers');
    expect(body?.kind === 'numbers' && body.numbers.map((n) => n.value)).toEqual(['1', '2', '3']);
  });

  it('then features, at most three', () => {
    const body = panelBody(project('a', { features, summary: 'S' }));
    expect(body?.kind === 'features' && body.features.map((f) => f.title)).toEqual([
      'F1',
      'F2',
      'F3',
    ]);
  });

  it('then the summary, else nothing', () => {
    expect(panelBody(project('a', { summary: 'S' }))).toEqual({ kind: 'summary', text: 'S' });
    expect(panelBody(project('a', { highlights: [], features: [], summary: '' }))).toBeUndefined();
  });

  it('chains feature names only next to key numbers', () => {
    expect(panelChain(project('a', { highlights, features }))).toEqual(['F1', 'F2', 'F3']);
    expect(panelChain(project('a', { features }))).toEqual([]);
    expect(panelChain(project('a', { highlights }))).toEqual([]);
  });
});

describe('installParts', () => {
  it('splits the first command from the rest', () => {
    expect(installParts('pip install x')).toEqual({ first: 'pip install x', more: 0 });
    expect(installParts('a\nb\nc')).toEqual({ first: 'a', more: 2 });
    expect(installParts(undefined)).toBeUndefined();
  });
});

describe('stackWindow', () => {
  it('shows everything when it fits, else six around the picked plate', () => {
    expect(stackWindow(4, 3, 6)).toEqual({ start: 0, end: 4 });
    expect(stackWindow(40, 0, 6)).toEqual({ start: 0, end: 6 });
    expect(stackWindow(40, 20, 6)).toEqual({ start: 18, end: 24 });
    expect(stackWindow(40, 39, 6)).toEqual({ start: 34, end: 40 });
  });
});
