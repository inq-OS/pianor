// Covers core_09.AC82: the final bar line and the repeat signs in their engraved shapes.
import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import type { Chart } from '../chart';
import { BARLINE_GAP, FINAL_THICK, REPEAT_THICK, barShapes, type BarStroke } from './barlines';
import { layoutStaff, type StaffLayout } from './staff';

const META = JSON.stringify({ id: 'bars', title: 'Bars', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'hand' } });
const chartOf = (body: string): Chart => {
  const out = compilePiece({ abc: `X:1\nT:Bars\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\n${body}`, meta: META });
  expect(out.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
  return out.chart!;
};
const lay = (chart: Chart): StaffLayout => layoutStaff(chart, { viewport: { width: 1366, height: 768 }, barsPerLine: 4 });
const THIN = 1.5;
const shapesOf = (layout: StaffLayout) => barShapes(layout.barlines, layout.repeatSigns ?? [], layout.staffSpace, THIN);
/** The strokes standing within `reach` pixels left of `x` on `system`, left to right. */
const near = (strokes: readonly BarStroke[], system: number, x: number, reach: number) =>
  strokes.filter((s) => s.system === system && s.x <= x + 0.5 && s.x >= x - reach).sort((a, b) => a.x - b.x);

describe('bar lines in their shapes (core_09.AC82)', () => {
  it('core_09.AC82 the end of a piece is a thin line, a clear gap and a thick line ending on the line\'s end', () => {
    const layout = lay(chartOf('C4 | D4 | E4 | F4 |]'));
    const S = layout.staffSpace;
    const end = layout.barlines.find((b) => b.kind === 'final')!;
    const [thin, thick] = near(shapesOf(layout).strokes, end.system, end.x, 2 * S);
    expect(thick!.width).toBeCloseTo(FINAL_THICK * S);
    expect(thick!.x + thick!.width / 2).toBeCloseTo(end.x);
    expect(thin!.width).toBe(THIN);
    // the gap between the two lines' ink is clear, so they never read as one fat line (the child's report)
    const gap = (thick!.x - thick!.width / 2) - (thin!.x + thin!.width / 2);
    expect(gap).toBeCloseTo(BARLINE_GAP * S);
    expect(gap).toBeGreaterThanOrEqual(0.25 * S);
  });

  it('core_09.AC82 a plain bar line is one thin line, and a piece ending in a repeat ends in the repeat sign alone', () => {
    const layout = lay(chartOf('|: C4 | D4 | E4 | F4 :|'));
    const S = layout.staffSpace;
    const shapes = shapesOf(layout);
    const inner = layout.barlines.find((b) => b.kind === 'single')!;
    expect(near(shapes.strokes, inner.system, inner.x, 0.1 * S).map((s) => s.width)).toEqual([THIN]);
    const end = layout.barlines.find((b) => b.kind === 'final')!;
    const strokes = near(shapes.strokes, end.system, end.x, 2 * S);
    // thin then thick, the repeat's dots before both: no final bar line drawn over it
    expect(strokes.map((s) => s.width)).toEqual([THIN, REPEAT_THICK * S]);
    const dots = shapes.dots.filter((d) => d.system === end.system && d.x < end.x && d.x > end.x - 2 * S);
    expect(dots).toHaveLength(2);
    for (const dot of dots) expect(dot.x + dot.r).toBeLessThan(strokes[0]!.x - THIN / 2);
  });

  it('core_09.AC82 a repeat end and start on one bar line share one thick line, a thin line and dots on each side', () => {
    const layout = lay(chartOf('|: C4 | D4 :|: E4 | F4 :|'));
    const S = layout.staffSpace;
    const shapes = shapesOf(layout);
    const signs = layout.repeatSigns!.filter((r) => r.x === layout.bars[2]!.x);
    expect(signs.map((r) => r.side).sort()).toEqual(['end', 'start']);
    const x = signs[0]!.x;
    const here = shapes.strokes.filter((s) => s.system === signs[0]!.system && Math.abs(s.x - x) < 2 * S);
    const thick = here.filter((s) => s.width > THIN);
    expect(thick).toHaveLength(2);
    expect(thick.every((s) => s.x === x)).toBe(true);
    expect(here.filter((s) => s.width === THIN).map((s) => Math.sign(s.x - x)).sort()).toEqual([-1, 1]);
  });
});
