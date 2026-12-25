// Covers ft_1_43 rule 7: a drawing of the pen kept in a step stands by its notes or its keys on any screen.
import { describe, expect, it } from 'vitest';
import { lessonChart } from '../lessons/chart';
import { fingerView } from './fingerMarks';
import { keepStroke, placeStroke, type DrawnOn, type Point } from './keptDrawing';
import { lessonKeys } from './lessonKeys';
import { DEFAULT_STAFF_SETTINGS, layoutOnOnePage } from './staffSettings';

const notes = [60, 64, 67, 72];
function picture(width: number, height: number, range = { low: 48, high: 72 }): DrawnOn {
  const layout = layoutOnOnePage(lessonChart({ shown: notes, answer: notes, played: 0 }, false), { viewport: { width, height }, allPlayTracks: true }, DEFAULT_STAFF_SETTINGS);
  const { keys } = lessonKeys(fingerView([], 0, 'fade'), range, { x: width * 0.05, y: height + 10, w: width * 0.9, h: 60 });
  return { staff: { layout, page: 0, x: 0, y: 0, k: 1, struck: notes.length }, keys, page: { x: 0, y: 0, w: width, h: height + 80 } };
}
const small = picture(900, 260), large = picture(1800, 700, { low: 36, high: 84 });
const head = (on: DrawnOn, i: number): Point => { const n = on.staff!.layout.notes[i]!; return [n.x, n.y]; };
const near = (a: Point, b: Point) => { expect(a[0]).toBeCloseTo(b[0], 3); expect(a[1]).toBeCloseTo(b[1], 3); };

describe('a kept drawing', () => {
  it('stands by the notes it was drawn on, on a screen of another size', () => {
    const kept = keepStroke('red', [head(small, 1), head(small, 2)], small);
    expect(kept.on).toBe('staff');
    const placed = placeStroke(kept, large)!;
    near(placed[0]!, head(large, 1));
    near(placed[1]!, head(large, 2));
    near(placeStroke(kept, small)![0]!, head(small, 1));
  });

  it('may begin before the first note and end after the last', () => {
    const { left, right, topLineY } = small.staff!.layout.systems[0]!;
    const points: Point[] = [[left, topLineY], [right, topLineY]], placed = placeStroke(keepStroke('blue', points, small), small)!;
    near(placed[0]!, points[0]!);
    near(placed[1]!, points[1]!);
  });

  it('stands on the keys it was drawn on, however many the keyboard has', () => {
    const middle = (on: DrawnOn): Point => { const k = on.keys!.find((key) => key.midi === 60)!; return [k.x + k.w / 2, k.y + k.h / 2]; };
    const kept = keepStroke('green', [middle(small)], small);
    expect(kept.on).toBe('keys');
    near(placeStroke(kept, large)![0]!, middle(large));
  });

  it('is held to the picture where the step has neither, and is not drawn where its staff is gone', () => {
    const bare: DrawnOn = { staff: null, keys: null, page: { x: 0, y: 0, w: 100, h: 50 } };
    const kept = keepStroke('red', [[50, 25]], bare);
    expect(kept).toMatchObject({ on: 'page', points: [[0.5, 0.5]] });
    near(placeStroke(kept, { ...bare, page: { x: 10, y: 0, w: 200, h: 100 } })![0]!, [110, 50]);
    expect(placeStroke(keepStroke('red', [head(small, 0)], small), bare)).toBeNull();
  });

  it('counts a tied note once, its second head being no strike', () => {
    const tied = { shown: notes, answer: notes, played: 0, ties: [0] }, layout = layoutOnOnePage(lessonChart(tied, false), { viewport: { width: 900, height: 260 }, allPlayTracks: true }, DEFAULT_STAFF_SETTINGS);
    const on: DrawnOn = { ...small, keys: null, staff: { ...small.staff!, layout } };
    const kept = keepStroke('red', [head(on, 1)], on);
    expect(kept.at).toBe(1);
    near(placeStroke(kept, small)![0]!, head(small, 1));
    near(placeStroke(kept, on)![0]!, head(on, 1));
  });
});
