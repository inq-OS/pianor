// Covers ft_1_32.AC20: the bars not asked faint, the clef of a line being read in ink. ft_1_32.AC28: the loop of a missed note framed on the staff, the rest of its bars faint.
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { faintSpans, loopSpans } from './loopSpan';
import { layoutStaff } from './staff';

const chart = chartFromAbc('CDEF GABc|^cBAG FEDC|C4 z4|', { length: '1/8' });
const layout = layoutStaff(chart, { viewport: { width: 1280, height: 720 } });
const E = 240;

/** The notes whose head stands in one of the spans. */
const under = (spans: readonly { system: number; left: number; right: number }[]) =>
  chart.notes.flatMap((n, i) => {
    const glyph = layout.notes.find((g) => g.index === i)!;
    return spans.some((s) => s.system === glyph.system && glyph.x >= s.left && glyph.x <= s.right) ? [n.tick] : [];
  });

describe('loopSpans', () => {
  it('frames the loop\'s notes alone and covers every other note of their bars', () => {
    const { inside, outside } = loopSpans(layout, chart, { from: 3 * E, to: 6 * E });
    expect(under(inside)).toEqual([3, 4, 5, 6].map((i) => i * E));
    expect(under(outside)).toEqual([0, 1, 2, 7].map((i) => i * E));
    // middle C hangs under the staff: the stretch reaches down to it
    const low = loopSpans(layout, chart, { from: 0, to: E }).inside[0]!;
    const c4 = layout.notes.find((g) => g.index === 0)!;
    expect(low.bottom).toBeGreaterThan(c4.y);
    expect(low.bottom).toBeGreaterThan(layout.systems[c4.system]!.bottomLineY);
  });

  it('goes over a bar line, and reaches no bar the loop does not', () => {
    const { inside, outside } = loopSpans(layout, chart, { from: 7 * E, to: 10 * E });
    expect(under(inside)).toEqual([7, 8, 9, 10].map((i) => i * E));
    expect(under(outside)).toEqual([0, 1, 2, 3, 4, 5, 6, 11, 12, 13, 14, 15].map((i) => i * E));
  });

  it('ft_1_32.AC28 frames a loop that ends with its bar to the bar line, so the beats its last note is held for stay in ink', () => {
    const { inside, outside } = loopSpans(layout, chart, { from: 16 * E, to: 16 * E });
    const bar = layout.bars.find((b) => b.index === 2)!;
    expect(inside.at(-1)!.right).toBe(bar.x + bar.width);
    expect(outside.filter((s) => s.system === bar.system && s.left >= bar.x + bar.width / 2)).toEqual([]);
  });
});

describe('faintSpans', () => {
  const long = chartFromAbc('CDEF GABc|cBAG FEDC|'.repeat(6), { length: '1/8', key: 'Gm' });
  const staff = layoutStaff(long, { viewport: { width: 1280, height: 720 } });
  const line = staff.bars.filter((b) => b.system === 1);

  it('ft_1_32.AC20 keeps the clef and key signature in ink on a line that starts with bars not asked, and fades a line with none asked from its clef', () => {
    expect(line.length).toBeGreaterThan(1);
    const asked = line.at(-1)!;
    const spans = faintSpans(staff, [{ from: 0, to: asked.index - 1 }, { from: asked.index + 1, to: long.bars.length - 1 }]);
    const own = spans.filter((s) => s.system === 1);
    expect(own).toHaveLength(1);
    expect(own[0]!.left).toBeGreaterThanOrEqual(line[0]!.x);
    expect(own[0]!.right).toBeLessThan(asked.x);
    expect(spans.find((s) => s.system === 0)!.left).toBeLessThan(staff.systems[0]!.left);
  });
});
