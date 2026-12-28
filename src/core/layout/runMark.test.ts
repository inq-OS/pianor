// Covers ft_1_35.AC2, ft_1_35.AC3, ft_1_32.AC28: a fix's and a walk's mark stands over the looped bars, clear of the lane's dots and the notes.
import { describe, expect, it } from 'vitest';
import littleSteps from '../../../tests/fixtures/charts/little-steps.v2.json';
import { chartSchema } from '../chart';
import { laneDots } from './beatLane';
import { RUN_MARK, runMarkPlace } from './runMark';
import { layoutStaff } from './staff';

const chart = chartSchema.parse(littleSteps);
const layout = layoutStaff(chart, { viewport: { width: 1366, height: 600 } });
const S = layout.staffSpace;
/** A mark three staff spaces wide and one high at size 1, growing with its size. */
const markBox = (size: number) => ({ w: 3 * S * size, h: 0.8 * S * size });

describe('the Tempo run\'s mark (ft_1_35 rule 15)', () => {
  it('ft_1_35.AC2 stands on a pill at the right end of the looped bar, at its biggest when no lane is shown', () => {
    const place = runMarkPlace(layout, [], 1, 1, markBox)!;
    const bar = layout.bars.find((b) => b.index === 1)!;
    expect(place.size).toBe(RUN_MARK.sizes[0]);
    expect(place.x + place.w).toBeCloseTo(bar.x + bar.width - RUN_MARK.inset * S, 6);
    expect(place.y + place.h).toBeLessThanOrEqual(layout.systems[bar.system]!.topLineY);
    expect(place.y).toBeGreaterThanOrEqual(0);
  });

  it('ft_1_35.AC3 never stands on the beat lane\'s dots', () => {
    const dots = laneDots(layout, chart, 'above');
    for (const bar of [0, 1, 2, 3]) {
      const place = runMarkPlace(layout, dots, bar, bar, markBox)!;
      const system = layout.bars.find((b) => b.index === bar)!.system;
      for (const d of dots.filter((d) => d.system === system)) {
        const clear = d.y + RUN_MARK.dotReach * S <= place.y || d.y - RUN_MARK.dotReach * S >= place.y + place.h;
        expect(clear).toBe(true);
      }
      // bigger than a section's mark, and on the sheet
      expect(place.size).toBeGreaterThan(1.25);
      expect(place.y).toBeGreaterThanOrEqual(0);
    }
  });

  it('ft_1_35.AC3 a walk over two lines stands over its first line\'s bars', () => {
    const second = layout.bars.find((b) => b.system === 1)!;
    const lastOfFirst = second.index - 1;
    const place = runMarkPlace(layout, [], lastOfFirst, second.index, markBox)!;
    const bar = layout.bars.find((b) => b.index === lastOfFirst)!;
    expect(place.x + place.w).toBeCloseTo(bar.x + bar.width - RUN_MARK.inset * S, 6);
  });

  it('ft_1_32.AC28 a loop\'s pill stands past its frame, before it where the line ends, and at its end when the frame fills the line: never on the clef', () => {
    const line = layout.bars.filter((b) => b.system === 1);
    const first = line[0]!, last = line.at(-1)!;
    const lineEnd = last.x + last.width;
    const at = (left: number, right: number) => runMarkPlace(layout, [], first.index, last.index, markBox, { left, right })!;
    const half = (first.x + lineEnd) / 2;
    expect(at(first.x, half).x).toBeGreaterThan(half);
    expect(at(half, lineEnd).x + at(half, lineEnd).w).toBeLessThan(half);
    const whole = at(first.x, lineEnd);
    expect(whole.x).toBeGreaterThan(first.x);
    expect(whole.x + whole.w).toBeLessThan(lineEnd);
  });
});
