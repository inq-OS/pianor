// Covers ft_1_72.AC3 on the staff: the band holds the moved tune's notes and leaves some of the written one's out.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { layoutStaff } from './staff';
import { reachBands } from './reachBand';

// C D E C over a bar, then the same tune from G
const chart = chartWith([60, 62, 64, 60, 67, 69, 71, 67].map((midi, i) => ({ tick: i * 480, dur: 480, midi })));
const layout = layoutStaff(chart, { viewport: { width: 700, height: 500 }, barsPerLine: 1 });
const bands = reachBands(layout, chart, { low: 67, high: 71 });

describe('the band of the keys within reach', () => {
  it('ft_1_72.AC3 stands at the same height on both lines: the moved notes inside it, the written ones outside', () => {
    expect(bands.map((b) => b.system)).toEqual([0, 1]);
    const inside = layout.notes.map((n) => { const b = bands[n.system]!; return n.y > b.y && n.y < b.y + b.h; });
    expect(inside).toEqual([false, false, false, false, true, true, true, true]);
    const [first, second] = bands.map((b, s) => layout.systems[s]!.bottomLineY - b.y);
    expect(first).toBeCloseTo(second!);
  });

  it('ft_1_72.AC3 ends half way to the next place over and under, from before the first note to the end of the line', () => {
    const S = layout.staffSpace, line = bands[1]!;
    const heads = layout.notes.filter((n) => n.system === 1);
    expect(line.y).toBeCloseTo(Math.min(...heads.map((n) => n.y)) - S / 4);
    expect(line.y + line.h).toBeCloseTo(Math.max(...heads.map((n) => n.y)) + S / 4);
    expect(line.x).toBeLessThan(Math.min(...heads.map((n) => n.x)));
    expect(line.x + line.w).toBeGreaterThan(Math.max(...heads.map((n) => n.x)));
  });

  it('ft_1_72.AC3 a key no note stands on has its band too, as the student finds the start', () => {
    const wide = reachBands(layout, chart, { low: 65, high: 71 })[1]!;
    expect(wide.h - bands[1]!.h).toBeCloseTo(layout.staffSpace / 2);
  });

  it('ft_1_72.AC3 reaches to its outer key as each line writes it, a D sharp in one and an E flat in the other', () => {
    const [sharp, flat] = [{ step: 'D', alter: 1, octave: 4 }, { step: 'E', alter: -1, octave: 4 }] as const;
    const plain = chartWith([60, 63, 64, 60, 60, 63, 64, 60].map((midi, i) => ({ tick: i * 480, dur: 480, midi })));
    const twice = { ...plain, notes: plain.notes.map((n, i) => (n.midi === 63 ? { ...n, spelling: i < 4 ? sharp : flat } : n)) };
    const page = layoutStaff(twice, { viewport: { width: 700, height: 500 }, barsPerLine: 1 }), both = reachBands(page, twice, { low: 63, high: 64 });
    for (const [note, s] of [[1, 0], [5, 1]] as const) expect(page.notes[note]!.y).toBeLessThan(both[s]!.y + both[s]!.h);
    expect(both[0]!.h - both[1]!.h).toBeCloseTo(page.staffSpace / 2);
  });
});
