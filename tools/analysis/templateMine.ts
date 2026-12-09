/**
 * Mining the first templates from written music (core_21 rule 4, program-difficulty 4.6 item 7): a bar's rhythm or figure
 * met in at least `MIN_PIECES` pieces becomes a template, with how many pieces and its first places. Pure; the CLI reads
 * the pieces and writes content/templates.
 */
import type { Chart } from '../../src/core/chart';
import { barShapes, reflect, type Figure, type RhythmCell, type TemplateRepository } from '../../src/core/templates';

/** AX-3 provisional: a shape is a template once three pieces use it (a pattern of one composer's habit stays out). */
export const MIN_PIECES = 3;
const PLACES = 5;

export interface MinedPiece {
  readonly id: string;
  readonly tags: readonly string[];
  readonly chart: Chart;
}

interface Tally<T> {
  shape: T;
  pieces: Set<string>;
  places: { piece: string; bar: number }[];
}

function keep<T>(tallies: Map<string, Tally<T>>, minPieces: number): [string, Tally<T>][] {
  return [...tallies.entries()]
    .filter(([, t]) => t.pieces.size >= minPieces)
    .sort((a, b) => b[1].pieces.size - a[1].pieces.size || a[0].localeCompare(b[0]));
}

const origin = (t: Tally<unknown>) => ({
  pieces: t.pieces.size,
  places: [...t.places].sort((a, b) => a.piece.localeCompare(b.piece) || a.bar - b.bar).slice(0, PLACES),
});

export function mineTemplates(pieces: readonly MinedPiece[], minPieces = MIN_PIECES): { cells: RhythmCell[]; figures: Figure[] } {
  const cells = new Map<string, Tally<Pick<RhythmCell, 'meter' | 'lengths'>>>();
  const figures = new Map<string, Tally<number[]>>();
  const count = <T>(map: Map<string, Tally<T>>, id: string, shape: T, piece: string, bar: number) => {
    const t = map.get(id) ?? { shape, pieces: new Set<string>(), places: [] };
    t.pieces.add(piece);
    t.places.push({ piece, bar });
    map.set(id, t);
  };
  for (const { id, chart } of pieces) {
    for (const s of barShapes(chart)) {
      const meter = chart.meterMap.filter((m) => m.tick <= chart.bars[s.bar - 1]!.startTick).at(-1) ?? chart.meterMap[0]!;
      const bar = (1920 * meter.num) / meter.den;
      // only a full bar is a cell: a pick-up or a last bar cut short is not a bar's rhythm
      if (s.lengths.reduce((sum, l) => sum + l.ticks, 0) === bar) count(cells, s.cell, { meter: { num: meter.num, den: meter.den }, lengths: [...s.lengths] }, id, s.bar);
      if (s.steps && s.figure) count(figures, s.figure, [...s.steps], id, s.bar);
    }
  }
  return {
    cells: keep(cells, minPieces).map(([cellId, t]) => ({ id: cellId, ...t.shape, from: origin(t) })),
    figures: keep(figures, minPieces).map(([figureId, t]) => ({ id: figureId, steps: t.shape, from: origin(t) })),
  };
}

/** The share of bars the repository matches, per group: a piece goes to the first of `groups` among its tags, else `other`. */
export function shareByGroup(pieces: readonly MinedPiece[], repo: TemplateRepository, groups: readonly string[]) {
  const rows = new Map<string, { pieces: number; bars: number; cells: number; figures: number }>();
  for (const { tags, chart } of pieces) {
    const group = groups.find((g) => tags.includes(g)) ?? 'other';
    const r = reflect(chart, repo);
    const row = rows.get(group) ?? { pieces: 0, bars: 0, cells: 0, figures: 0 };
    row.pieces++;
    row.bars += r.share.bars;
    row.cells += r.bars.filter((b) => b.cell).length;
    row.figures += r.bars.filter((b) => b.figure).length;
    rows.set(group, row);
  }
  return [...groups, 'other'].filter((g) => rows.has(g)).map((group) => {
    const r = rows.get(group)!;
    return { group, pieces: r.pieces, bars: r.bars, cells: r.bars ? r.cells / r.bars : 0, figures: r.bars ? r.figures / r.bars : 0 };
  });
}
