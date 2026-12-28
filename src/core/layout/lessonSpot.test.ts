// Covers core_17 rule 11: what a lesson's spotlight lights, and where the three answers of a pick stand.
import { describe, expect, it } from 'vitest';
import { lessonChart } from '../lessons/chart';
import { lessonKeys } from './lessonKeys';
import { fingerView } from './fingerMarks';
import { keysSpot, pressSpan, staffSpot } from './lessonSpot';
import { pickCards } from './pickCards';
import { overlap, rectBottom, rectRight } from './rect';
import { lightIn } from './spotlight';
import { DEFAULT_STAFF_SETTINGS, layoutOnOnePage } from './staffSettings';

const notes = [60, 64, 67, 72, 84];
const layout = layoutOnOnePage(lessonChart({ shown: notes, answer: notes, played: 0 }, false), { viewport: { width: 1800, height: 520 }, allPlayTracks: true }, DEFAULT_STAFF_SETTINGS);

describe('a lesson\'s spotlight', () => {
  it('lights the whole staff with every note on it, high or low', () => {
    const spot = staffSpot(layout)!;
    for (const n of layout.notes) {
      expect(n.x).toBeGreaterThan(spot.x);
      expect(n.x).toBeLessThan(rectRight(spot));
      expect(n.y).toBeGreaterThan(spot.y);
      expect(n.y).toBeLessThan(rectBottom(spot));
    }
  });

  it('lights only the notes or keys of its span; none there, nothing', () => {
    const spot = staffSpot(layout, [1, 2])!, lit = layout.notes.filter((n) => n.x > spot.x && n.x < rectRight(spot));
    expect(lit.map((n) => n.index)).toEqual([1, 2]);
    expect(staffSpot(layout, [7, 9])).toBeNull();
    const { keys } = lessonKeys(fingerView([], 0, 'fade'), { low: 48, high: 72 }, { x: 0, y: 10, w: 300, h: 40 });
    expect(keysSpot(keys)).toMatchObject({ x: 0, y: 10, w: 300, h: 40 });
    expect(keysSpot(keys, [60, 60])!.w).toBeCloseTo(20);
    expect(keysSpot(keys, [90, 91])).toBeNull();
  });

  it('leaves the light out of the dark, which fills the rest', () => {
    const area = { x: 0, y: 30, w: 320, h: 100 }, { light, shades } = lightIn(area, { x: 100, y: 50, w: 40, h: 20 });
    expect(shades.some((s) => overlap(s, light))).toBe(false);
    expect(shades.reduce((sum, s) => sum + s.w * s.h, light.w * light.h)).toBe(320 * 100);
  });

  it('takes a press as its first note, one outside as its other end, and one inside as a new beginning', () => {
    expect(pressSpan(undefined, 3)).toEqual([3, 3]);
    expect(pressSpan([3, 3], 5)).toEqual([3, 5]);
    expect(pressSpan([3, 5], 1)).toEqual([1, 5]);
    expect(pressSpan([1, 5], 2)).toEqual([2, 2]);
  });
});

it('the three answers of a pick stand apart on the picture, under a staff beside them', () => {
  for (const of of ['words', 'staff', 'keys'] as const) {
    for (const beside of [true, false]) {
      const cards = pickCards(320, 150, of, beside);
      expect(cards.every((c) => c.x >= 0 && c.y >= 0 && rectRight(c) <= 320 && rectBottom(c) <= 150)).toBe(true);
      expect(overlap(cards[0]!, cards[1]!) || overlap(cards[1]!, cards[2]!)).toBe(false);
      if (beside) expect(cards[0]!.y).toBeGreaterThan(75);
    }
  }
});
