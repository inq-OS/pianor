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

describe('a key change inside a line', () => {
  // two flats, then none from bar 1 on, then one sharp from bar 3 on: all on one line
  const flats = chartFromAbc('CDEF GABc|cBAG FEDC|CDEF GABc|cBAG FEDC|', { length: '1/8', key: 'Gm' });
  const bar = flats.bars[1]!.startTick;
  const changing: typeof flats = { ...flats, keyMap: [...flats.keyMap, { tick: bar, fifths: 0, mode: 'major' }, { tick: 3 * bar, fifths: 1, mode: 'major' }] };
  const staff = layoutStaff(changing, { viewport: { width: 1280, height: 720 }, barsPerLine: 4 });
  const covered = (spans: readonly { left: number; right: number }[], x: number) => spans.some((s) => x >= s.left && x <= s.right);
  const signsOf = (index: number) => staff.keySignature.filter((k) => k.bar === index);

  it('ft_1_32.AC20 stays in ink before the bars read by it, with the notes of its own bar faint', () => {
    expect([signsOf(1).length, signsOf(3).length]).toEqual([2, 1]);
    const spans = faintSpans(staff, [{ from: 0, to: 1 }, { from: 3, to: 3 }]);
    expect(signsOf(1).filter((k) => covered(spans, k.x))).toEqual([]);
    expect(staff.notes.filter((n) => n.bar < 2 && !covered(spans, n.x))).toEqual([]);
    // the change after the bars played says nothing about them
    expect(signsOf(3).filter((k) => !covered(spans, k.x))).toEqual([]);
  });

  it('fades once a later change is the one the bars are read by', () => {
    const spans = faintSpans(staff, [{ from: 0, to: 2 }]);
    expect(signsOf(1).filter((k) => !covered(spans, k.x))).toEqual([]);
    expect(signsOf(3).filter((k) => covered(spans, k.x))).toEqual([]);
  });

  it('ft_1_32.AC28 stays in ink in the bar of a missed note\'s loop that starts past it', () => {
    const { outside } = loopSpans(staff, changing, { from: bar + 4 * E, to: bar + 6 * E });
    expect(signsOf(1).filter((k) => covered(outside, k.x))).toEqual([]);
    expect(staff.notes.filter((n) => n.bar === 1 && n.x < staff.notes.find((m) => changing.notes[m.index]!.tick === bar + 3 * E)!.x && !covered(outside, n.x))).toEqual([]);
  });
});
