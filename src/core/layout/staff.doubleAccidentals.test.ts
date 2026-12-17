// Double sharps and double flats on the staff (core_09.AC83): Chopin's C-sharp minor writes F double sharp and C double sharp.
import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart/schema.ts';
import { compilePiece } from '../piece/compile.ts';
import { ACCIDENTAL_BOX, accidentalColumns, accidentalKind } from './accidentals.ts';
import { layoutStaff } from './staff.ts';

function chartOf(body: string, key = 'C'): Chart {
  const abc = `X:1\nT:doubles\nM:4/4\nL:1/4\nQ:1/4=80\nK:${key}\n${body}`;
  const meta = { id: 'doubles', title: 'doubles', level: 5, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'hand' } };
  const out = compilePiece({ abc, meta: JSON.stringify(meta) });
  if (!out.chart) throw new Error(out.diagnostics.map((d) => d.message).join('\n'));
  return out.chart;
}

const lay = (chart: Chart) => layoutStaff(chart, { viewport: { width: 1366, height: 768 } });

describe('double sharps and flats on the staff (core_09.AC83)', () => {
  it('core_09.AC83 a double sharp and a double flat print their own sign', () => {
    const layout = lay(chartOf('^^F __B G c |]'));
    expect(layout.notes.map((n) => n.accidental?.alter ?? null)).toEqual([2, -2, null, null]);
    expect(accidentalKind(2)).toBe('doubleSharp');
    expect(accidentalKind(-2)).toBe('doubleFlat');
  });

  it('core_09.AC83 in C-sharp minor a sharp after a double sharp of the bar prints again, and the bar line ends the double sharp', () => {
    const layout = lay(chartOf('^^F ^F ^^F G | F4 |]', 'C#m'));
    expect(layout.notes.map((n) => n.accidental?.alter ?? null)).toEqual([2, 1, 2, null, null]);
  });

  it('core_09.AC83 the double flat is wider than a flat, and a chord stacks it like any sign', () => {
    expect(ACCIDENTAL_BOX.doubleFlat.width).toBeGreaterThan(ACCIDENTAL_BOX.flat.width);
    expect(accidentalColumns([{ position: 0, alter: -2 }, { position: 2, alter: 2 }])).toEqual([1, 0]);
  });
});
