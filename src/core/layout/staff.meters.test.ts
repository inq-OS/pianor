// A meter change on the staff (core_09.AC78): the new time signature at the start of its bar, bars as long as their meter.
import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart/schema.ts';
import { compilePiece } from '../piece/compile.ts';
import { layoutStaff, type StaffLayout } from './staff.ts';

function chartOf(body: string, meter = '4/4', hands = ['RH']): Chart {
  const abc = `X:1\nT:meters\nM:${meter}\nL:1/8\nQ:1/4=80\nK:C\n${body}`;
  const meta = { id: 'meters', title: 'meters', level: 5, status: 'draft', hands, phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'hand' } };
  const out = compilePiece({ abc, meta: JSON.stringify(meta) });
  if (!out.chart) throw new Error(out.diagnostics.map((d) => d.message).join('\n'));
  return out.chart;
}

const lay = (chart: Chart, barsPerLine?: number): StaffLayout =>
  layoutStaff(chart, { viewport: { width: 1366, height: 768 }, ...(barsPerLine === undefined ? {} : { barsPerLine }) });

describe('a meter change on the staff (core_09.AC78)', () => {
  it('core_09.AC78 draws the new time signature at the start of its bar, before its first note', () => {
    const layout = lay(chartOf('c8 | c8 |\nM:3/4\nc6 | c6 |]'), 4);
    expect(layout.timeSignatures.map((t) => `${t.num}/${t.den}`)).toEqual(['4/4', '3/4']);
    const bar = layout.bars[2]!;
    const time = layout.timeSignatures[1]!;
    const first = layout.notes.find((n) => n.bar === 2)!;
    expect(time.system).toBe(bar.system);
    expect(time.x).toBeGreaterThan(bar.x);
    expect(time.x + time.digitHeight * 0.3).toBeLessThan(first.x - first.headRx);
    expect(time.yNum).toBe(layout.timeSignatures[0]!.yNum);
  });

  it.each([['a new time', ''], ['a new key and time', 'K:D\n']])('core_09.AC78 a repeat that starts at %s stands after the signs and before the notes', (_name, key) => {
    const chart = chartOf(`c8 | c8 |\nM:3/4\n${key}c6 | c6 |]`);
    const layout = lay({ ...chart, repeats: [{ startBar: 2, endBar: 3 }] }, 4);
    const time = layout.timeSignatures[1]!, start = layout.repeatSigns!.find((r) => r.side === 'start')!, first = layout.notes.find((n) => n.bar === 2)!;
    expect(start.x).toBeGreaterThan(time.x + time.digitHeight * 0.3);
    expect(start.x + layout.staffSpace).toBeLessThan(first.x - first.headRx);
  });

  it('core_09.AC78 a line that starts with the change shows it where the line keeps its time signature', () => {
    const layout = lay(chartOf('c8 | c8 |\nM:3/4\nc6 | c6 |]'), 2);
    const time = layout.timeSignatures[1]!;
    expect(time.system).toBe(1);
    expect(time.x).toBeCloseTo(layout.timeSignatures[0]!.x, 6);
  });

  it('core_09.AC78 a bar is as wide as its share of the widest bar, and a whole-bar rest of the new meter is whole', () => {
    const layout = lay(chartOf('c8 | c8 |\nM:2/4\nZ | c4 |]'), 4);
    const [a, , c] = layout.bars;
    expect(c!.width / a!.width).toBeCloseTo(0.5, 2);
    expect(layout.rests[0]!.value).toBe('whole');
  });

  it('core_09.AC40 a pick-up of six eighths joins the four of the half bar it ends with, not its first four', () => {
    const layout = lay(chartOf('cdefga | c8 | c2 |]'));
    expect(layout.beams.map((b) => b.notes)).toEqual([[0, 1], [2, 3, 4, 5]]);
  });

  it('core_09.AC78 eighths are beamed by the meter of their bar: by the half bar in 4/4, in threes in 6/8', () => {
    const layout = lay(chartOf('cdef gfed |\nM:6/8\ncde fed |]'));
    const sizes = layout.beams.map((b) => b.notes.length);
    expect(sizes).toEqual([4, 4, 3, 3]);
  });

  it('core_09.AC78 every staff of a grand staff shows the change', () => {
    const body = 'V:RH clef=treble\nc8 |\nM:3/4\nc6 |]\nV:LH clef=bass\nC,8 |\nM:3/4\nC,6 |]\n';
    const layout = lay(chartOf(body, '4/4', ['RH', 'LH']));
    expect(layout.timeSignatures.filter((t) => t.num === 3).map((t) => t.staff)).toEqual([0, 1]);
  });

  it('core_09.AC78 a pick-up before a change keeps its beats counted from the first meter\'s bar end', () => {
    const layout = lay(chartOf('cd | c8 |\nM:6/8\ncde fed | c4 |]'));
    expect(layout.timeSignatures.map((t) => `${t.num}/${t.den}`)).toEqual(['4/4', '6/8']);
    expect(layout.beams.map((b) => b.notes.length)).toEqual([2, 3, 3]);
  });
});
