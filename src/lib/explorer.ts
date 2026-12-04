import type { Feature, Highlight, Project } from '../data/types';

import { mapEntries } from './companyMap';

/**
 * The "stack of projects" on the home page: one isometric plate per project,
 * a list of cards next to it and a panel for the picked one. Everything here
 * is computed from the standard project fields only.
 */

/**
 * Neutral 7×7 pixel glyphs drawn on the plates. They say nothing about the
 * project (the data is someone else's): a glyph is only a visual name tag,
 * picked by the project's id so it never changes between visits.
 */
export const GLYPHS: readonly (readonly string[])[] = [
  // diamond
  ['...#...', '..#.#..', '.#...#.', '#.....#', '.#...#.', '..#.#..', '...#...'],
  // framed dot
  ['#######', '#.....#', '#.....#', '#..#..#', '#.....#', '#.....#', '#######'],
  // plus
  ['..###..', '..#.#..', '###.###', '#.....#', '###.###', '..#.#..', '..###..'],
  // checker
  ['#.#.#.#', '.......', '#.#.#.#', '.......', '#.#.#.#', '.......', '#.#.#.#'],
  // stairs
  ['......#', '.....##', '....###', '...####', '..#####', '.######', '#######'],
  // peak
  ['...#...', '..###..', '.##.##.', '##...##', '#.....#', '.......', '#######'],
  // hourglass
  ['#######', '.#...#.', '..#.#..', '...#...', '..#.#..', '.#...#.', '#######'],
  // bars
  ['.....#.', '...#.#.', '...#.#.', '.#.#.#.', '.#.#.#.', '.#.#.#.', '#######'],
  // spiral
  ['#######', '......#', '.####.#', '.#..#.#', '.#....#', '.######', '.......'],
  // wave
  ['.......', '##...##', '#.#.#.#', '#..#..#', '.......', '##...##', '..###..'],
];

/** FNV-1a over the id's UTF-16 code units: small, stable, well spread. */
export function hashId(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Index into GLYPHS for a project id; the same id always gets the same glyph. */
export function glyphIndex(id: string, count = GLYPHS.length): number {
  return count > 0 ? hashId(id) % count : 0;
}

/**
 * Glyphs for a whole list of ids: each starts at its own glyphIndex and,
 * if an earlier id already took that glyph, moves on to the next free one —
 * so up to GLYPHS.length projects never share a glyph. Still fully decided
 * by the ids (and their order), so it is the same on every visit.
 */
export function assignGlyphs(ids: readonly string[]): Map<string, number> {
  const out = new Map<string, number>();
  const used = new Set<number>();
  for (const id of ids) {
    if (out.has(id)) continue;
    let g = glyphIndex(id);
    if (used.size < GLYPHS.length) {
      while (used.has(g)) g = (g + 1) % GLYPHS.length;
    }
    used.add(g);
    out.set(id, g);
  }
  return out;
}

/** Filled cells of a glyph as [column, row] pairs. */
export function glyphCells(index: number): [number, number][] {
  const rows = GLYPHS[index] ?? GLYPHS[0] ?? [];
  const cells: [number, number][] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === '#') cells.push([x, y]);
  });
  return cells;
}

export interface StackEntry {
  project: Project;
  /** The project this one is part of (a top-level project in the data). */
  parent: Project | undefined;
  /** The next plate down is its parent or a sibling under the same parent. */
  onNext: boolean;
}

/**
 * Plates from the top of the stack to the bottom (cards in the same order).
 * Top-level projects keep the catalogue order (featured → status → name, as
 * the data is sorted); a child sits right on top of its parent — directly
 * above it — so it reads as "part of" that plate. One level only, like the
 * rest of the site, so broken or circular parents can't loop.
 */
export function stackEntries(projects: readonly Project[]): StackEntry[] {
  const byId = new Map(projects.map((p) => [p.id, p]));
  const out: StackEntry[] = [];
  const entries = mapEntries(projects);
  for (const { project, parentId } of entries) {
    if (parentId) continue;
    const children = entries.filter((e) => e.parentId === project.id);
    for (const child of children) {
      out.push({ project: child.project, parent: byId.get(project.id), onNext: true });
    }
    out.push({ project, parent: undefined, onNext: false });
  }
  return out;
}

/**
 * With more plates than fit, the stack shows a window of `size` of them
 * around the picked one (two above it when possible); [start, end).
 */
export function stackWindow(
  count: number,
  index: number,
  size: number,
): { start: number; end: number } {
  if (count <= size) return { start: 0, end: count };
  const start = Math.min(Math.max(0, index - 2), count - size);
  return { start, end: start + size };
}

/** The card's "what it does" line: the tagline, else the first sentence of the summary. */
export function oneLiner(project: Project): string | undefined {
  if (project.tagline) return project.tagline;
  if (!project.summary) return undefined;
  const text = project.summary.trim();
  const match = /^.+?[.!?。！？](?=\s|$)/su.exec(text);
  return (match ? match[0] : text).trim() || undefined;
}

export type PanelBody =
  | { kind: 'numbers'; numbers: Highlight[] }
  | { kind: 'features'; features: Feature[] }
  | { kind: 'summary'; text: string };

const PANEL_ITEMS = 3;

/**
 * What fills the "how it works" box, by priority: key numbers, else what it
 * can do, else the summary. Undefined = nothing to show, no box at all.
 */
export function panelBody(project: Project): PanelBody | undefined {
  if (project.highlights.length > 0)
    return { kind: 'numbers', numbers: project.highlights.slice(0, PANEL_ITEMS) };
  if (project.features.length > 0)
    return { kind: 'features', features: project.features.slice(0, PANEL_ITEMS) };
  if (project.summary) return { kind: 'summary', text: project.summary };
  return undefined;
}

/**
 * With both numbers and features, the features also show as a short chain
 * of their names ("Teach → Check → Run"); otherwise there is no chain.
 */
export function panelChain(project: Project): string[] {
  if (project.highlights.length === 0 || project.features.length === 0) return [];
  return project.features.slice(0, PANEL_ITEMS).map((f) => f.title);
}

/** The first install command and how many more there are (normalized: one per line). */
export function installParts(
  install: string | undefined,
): { first: string; more: number } | undefined {
  if (!install) return undefined;
  const lines = install.split('\n').filter((l) => l.trim().length > 0);
  const first = lines[0];
  return first ? { first, more: lines.length - 1 } : undefined;
}
