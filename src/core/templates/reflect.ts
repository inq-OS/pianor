/**
 * Reflection, the matching half (core_21 rule 3, program-difficulty 4.6 item 7): each bar of a hand matched to the rhythm
 * cell and the figure of the repository that are exactly its shape. In core, not in a tool, because the game reads pieces
 * written at home too.
 */
import type { Chart } from '../chart';
import type { Figure, RhythmCell } from './schema.ts';
import { barShapes } from './shape.ts';

export interface TemplateRepository {
  readonly cells: readonly RhythmCell[];
  readonly figures: readonly Figure[];
}

export interface Reflection {
  readonly bars: readonly { hand: string; bar: number; cell: string | null; figure: string | null }[];
  /** How many bars were read, and the share of them a cell and a figure matched (0 when there are none). */
  readonly share: { bars: number; cells: number; figures: number };
}

export function reflect(chart: Chart, repo: TemplateRepository): Reflection {
  const cells = new Set(repo.cells.map((c) => c.id));
  const figures = new Set(repo.figures.map((f) => f.id));
  const bars = barShapes(chart).map((s) => ({
    hand: s.hand,
    bar: s.bar,
    cell: cells.has(s.cell) ? s.cell : null,
    figure: s.figure !== null && figures.has(s.figure) ? s.figure : null,
  }));
  const share = (n: number) => (bars.length === 0 ? 0 : n / bars.length);
  return { bars, share: { bars: bars.length, cells: share(bars.filter((b) => b.cell).length), figures: share(bars.filter((b) => b.figure).length) } };
}
