// Covers ft_1_57.AC4.
import { describe, expect, it } from 'vitest';
import { topSpot, type TopSpan } from './topSpot';

const spot = (...taken: TopSpan[]) => topSpot({ width: 320, hand: 20, playing: 52, left: 27, right: 292, gap: 6, taken });
const covers = (x: number, w: number, s: TopSpan) => x < s.x + s.width && x + w > s.x;

describe("where the auto-player's hand stands at the top", () => {
  it('ft_1_57.AC4 is the centre with nothing drawn there, or only things clear of it', () => {
    expect(spot()).toBe(150);
    expect(spot({ x: 278, width: 9 }, { x: 30, width: 25 })).toBe(150);
  });

  it('ft_1_57.AC4 is right beside a mark at the centre, never on it', () => {
    const mark = { x: 150, width: 20 };
    expect(spot(mark)).toBe(176);
    expect(covers(spot(mark), 52, mark)).toBe(false);
  });

  it('ft_1_57.AC4 is right of a row that ends between two pixels', () => {
    expect(spot({ x: 119, width: 34 }, { x: 159, width: 29.2 })).toBe(195);
  });

  it('ft_1_57.AC4 is left of the mark, with room for the grade and the stop, where a row fills the right side', () => {
    const mark = { x: 145, width: 30 }, steps = { x: 190, width: 104 };
    expect(spot(mark, steps)).toBe(145 - 6 - 52);
  });

  it('ft_1_57.AC4 takes a stretch wide enough for the hand alone when there is no wider one', () => {
    expect(spot({ x: 60, width: 190 })).toBe(256);
  });
});
