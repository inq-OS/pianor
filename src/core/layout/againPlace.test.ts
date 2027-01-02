// Covers ft_1_32.AC32: the sign of why a run is asked again stands by the run's first note and covers nothing.
import { describe, expect, it } from 'vitest';
import littleSteps from '../../../tests/fixtures/charts/little-steps.v2.json';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { chartSchema, type Chart } from '../chart';
import { AGAIN_PLACE, againPlace } from './againPlace';
import { laneDots } from './beatLane';
import { layoutStaff } from './staff';

const chart = chartSchema.parse(littleSteps);
const layout = layoutStaff(chart, { viewport: { width: 1366, height: 600 } });
const S = layout.staffSpace;
const RATIO = 2.4;

describe('the place of the sign of a run asked again (ft_1_32 rule 22)', () => {
  it('ft_1_32.AC32 stands past the first note, on no note, stem, staff line or dot of the lane', () => {
    for (const lane of [[], laneDots(layout, chart, 'above')]) for (const note of layout.notes) {
      const place = againPlace(layout, { system: note.system, from: note.column }, RATIO, lane, [], 600);
      expect(place).not.toBeNull();
      const { x, y, w, h } = place!;
      const over = (left: number, right: number, top: number, bottom: number) => right > x && left < x + w && bottom > y && top < y + h;
      for (const n of layout.notes) {
        expect(over(n.x - n.headRx, n.x + n.headRx, n.y - n.headRy, n.y + n.headRy)).toBe(false);
        if (n.stem) expect(over(n.stem.x, n.stem.x, Math.min(n.stem.y1, n.stem.y2), Math.max(n.stem.y1, n.stem.y2))).toBe(false);
      }
      for (const s of layout.systems) expect(over(0, layout.width, s.topLineY, s.bottomLineY)).toBe(false);
      for (const d of lane.filter((l) => l.system === note.system)) expect(d.y > y && d.y < y + h).toBe(false);
      expect(x + w).toBeLessThanOrEqual(layout.systems[note.system]!.right + 0.001);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y + h).toBeLessThanOrEqual(600);
    }
  });

  it('ft_1_32.AC32 keeps clear of a mark that stands there already, and shows nothing with no room at all', () => {
    const first = layout.notes[0]!;
    const at = { system: 0, from: first.column };
    const free = againPlace(layout, at, RATIO, [], [], 600)!;
    const mark = { left: free.x, right: free.x + free.w, top: free.y, bottom: free.y + free.h };
    const moved = againPlace(layout, at, RATIO, [], [mark], 600);
    if (moved) expect(moved.y >= mark.bottom || moved.y + moved.h <= mark.top).toBe(true);
    expect(againPlace(layout, at, RATIO, [], [{ left: 0, right: layout.width, top: 0, bottom: 600 }], 600)).toBeNull();
    expect(free.x).toBeCloseTo(first.column + AGAIN_PLACE.past * S, 6);
  });

  it('ft_1_32.AC32 covers a slur rather than a note of the line under it, and neither where there is room', () => {
    // two lines of two bars with a tall slur over each, as First sight shows a made tune
    const slurred: Chart = chartFromAbc('e c g e | c e g f | f a f a | g4 |]');
    slurred.slurs = [[0, 7], [8, 12]].map(([a, b]) => ({ track: slurred.notes[0]!.track, voice: 1, startTick: slurred.notes[a!]!.tick, endTick: slurred.notes[b!]!.tick }));
    for (const height of [420, 480, 560, 700, 900]) {
      const own = layoutStaff(slurred, { viewport: { width: 1366, height }, barsPerLine: 2, unnamed: true }), first = own.notes[0]!;
      const place = againPlace(own, { system: 0, from: first.column }, RATIO, [], [], height);
      if (place) for (const n of own.notes) expect(n.x + n.headRx > place.x && n.x - n.headRx < place.x + place.w && n.y + n.headRy > place.y && n.y - n.headRy < place.y + place.h).toBe(false);
    }
  });

  it('ft_1_32.AC32 covers no accidental, tie or mistake ring near the first note', () => {
    const first = layout.notes[0]!;
    const at = { system: 0, from: first.column };
    const free = againPlace(layout, at, RATIO, [], [], 600)!;
    const mid = { x: free.x + free.w / 2, y: free.y + free.h / 2 };
    const apart = (place: typeof free | null) => place === null || place.y + place.h <= mid.y || place.y >= mid.y || place.x >= mid.x || place.x + place.w <= mid.x;
    expect(apart(free)).toBe(false);
    expect(apart(againPlace({ ...layout, ties: [{ system: 0, staff: 0, from: 0, to: 1, x1: 0, x2: layout.width, y: mid.y, up: true, height: 1 }] }, at, RATIO, [], [], 600))).toBe(true);
    const sharp = { ...first, x: mid.x + S, accidental: { alter: 1, x: mid.x, y: mid.y }, accidentalLeft: mid.x - 0.5 * S };
    expect(apart(againPlace({ ...layout, notes: [...layout.notes, sharp] }, at, RATIO, [], [], 600))).toBe(true);
    const ring = { left: mid.x - 0.5 * S, right: mid.x + 0.5 * S, top: mid.y - 0.5 * S, bottom: mid.y + 0.5 * S };
    expect(apart(againPlace(layout, at, RATIO, [], [ring], 600))).toBe(true);
  });
});
