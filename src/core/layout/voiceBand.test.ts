// Covers ft_1_72.AC3 on the staff: the voice's band holds the moved tune's notes and leaves some of the written one's out.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { layoutStaff } from './staff';
import { voiceBands } from './voiceBand';

// C D E C over a bar, then the same tune from G
const chart = chartWith([60, 62, 64, 60, 67, 69, 71, 67].map((midi, i) => ({ tick: i * 480, dur: 480, midi })));
const layout = layoutStaff(chart, { viewport: { width: 700, height: 500 }, barsPerLine: 1 });
const bands = voiceBands(layout, chart, { low: 67, high: 71 });

describe('the band of the keys the voice reaches', () => {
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
    const wide = voiceBands(layout, chart, { low: 65, high: 71 })[1]!;
    expect(wide.h - bands[1]!.h).toBeCloseTo(layout.staffSpace / 2);
  });
});
