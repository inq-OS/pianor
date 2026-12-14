// Covers ft_1_32.AC21, ft_1_64.AC8.
import { describe, expect, it } from 'vitest';
import { C } from '../ui/pixel/palette';
import { CLEF_PRIZE_ROWS, clefPrize, signaturePrize } from './rewardNotes';

const count = (pixels: ArrayLike<number>, colour: number) => Array.from(pixels).filter((p) => p === colour).length;

describe('the clef prize in the book', () => {
  it('ft_1_32.AC21 is an empty placeholder before the piece is learned, and in its medal once learned', () => {
    const empty = clefPrize(null);
    expect(empty.height).toBe(CLEF_PRIZE_ROWS);
    expect(count(empty.pixels, C.lock)).toBeGreaterThan(0);
    expect(count(empty.pixels, C.gold)).toBe(0);
    const gold = clefPrize('gold');
    expect(count(gold.pixels, C.gold)).toBeGreaterThan(0);
    expect(count(gold.pixels, C.lock)).toBe(0);
    expect(count(clefPrize('bronze').pixels, C.orangeDark)).toBeGreaterThan(0);
  });
});

describe('the time signature prize', () => {
  it('ft_1_64.AC8 is the piece\'s own two numbers, an outline before it is won and in its medal once won', () => {
    const empty = signaturePrize(3, 4, null);
    expect(empty.height).toBe(13);
    expect(empty.width).toBe(5);
    expect(count(empty.pixels, C.lock)).toBeGreaterThan(0);
    expect(count(empty.pixels, C.gold)).toBe(0);
    const gold = signaturePrize(3, 4, 'gold');
    expect(count(gold.pixels, C.gold)).toBeGreaterThan(0);
    expect(count(gold.pixels, C.lock)).toBe(0);
    // twelve-eight is wider than three-four, and its numbers differ from four-four's
    expect(signaturePrize(12, 8, 'silver').width).toBe(9);
    expect(Array.from(signaturePrize(4, 4, 'gold').pixels)).not.toEqual(Array.from(gold.pixels));
  });
});
