// Lines that hold the same bars in different keys (ft_1_72 rule 2, ft_1_76 rule 2): note under note.
import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart/schema.ts';
import { compilePiece } from '../piece/compile.ts';
import { layoutStaff } from './staff.ts';

function chartOf(body: string): Chart {
  const meta = { id: 'a', title: 'a', level: 5, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'hand' } };
  const out = compilePiece({ abc: `X:1\nT:a\nM:4/4\nL:1/4\nQ:1/4=80\nK:C\n${body}`, meta: JSON.stringify(meta) });
  if (!out.chart) throw new Error(out.diagnostics.map((d) => d.message).join('\n'));
  return out.chart;
}
const columns = (chart: Chart, aligned: boolean) => {
  const { notes, fits } = layoutStaff(chart, { viewport: { width: 1920, height: 900 }, barsPerLine: 2, aligned });
  const line = (from: number) => notes.filter((n) => Math.floor(n.bar / 2) === from).map((n) => Math.round(n.x * 100) / 100);
  return { above: line(0), below: line(1), fits };
};

describe('lines of the same bars', () => {
  it('ft_1_76.AC6 ft_1_72.AC7 stand note under note, whatever the signature and the accidentals of each', () => {
    const accidentals = chartOf('C E D E | ^F2 G2 | C _E D _E | F2 _G2 |]'), keys = chartOf('c e d2 | ^f4 |\nK:Eb\nc e =d2 | f4 |]');
    for (const chart of [accidentals, keys]) {
      const { above, below, fits } = columns(chart, true);
      expect(fits).toBe(true);
      expect(below).toEqual(above);
      expect(columns(chart, false).below).not.toEqual(columns(chart, false).above);
    }
  });
});
