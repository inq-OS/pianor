// Covers ft_1_32.AC21, ft_1_64.AC8, ft_1_35.AC6, ft_1_67.AC4.
import { describe, expect, it } from 'vitest';
import { C } from '../ui/pixel/palette';
import { fromAscii } from '../ui/pixel/bitmap';
import { tinted } from '../ui/pixel/frames';
import { barlinePrize, CLEF_PRIZE_ROWS, clefPrize, medalChip, medalValueIcon, metronomePrize, signaturePrize } from './rewardNotes';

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

describe('the metronome mark prize', () => {
  it('ft_1_35.AC6 is the quarter, the equals sign and the number, an outline before it is won and in its medal once won', () => {
    const empty = metronomePrize(84, null, false);
    expect(empty.height).toBe(9);
    // the note (3), the sign (3), two digits (7), a column between each and the outline round them
    expect(empty.width).toBe(3 + 1 + 3 + 1 + 7 + 2);
    expect(count(empty.pixels, C.lock)).toBeGreaterThan(0);
    expect(count(empty.pixels, C.gold)).toBe(0);
    const gold = metronomePrize(84, 'gold', true);
    expect(count(gold.pixels, C.gold)).toBeGreaterThan(0);
    expect(count(gold.pixels, C.lock)).toBe(0);
    expect(metronomePrize(120, 'silver', true).width).toBe(empty.width + 4);
    // won below bronze: plain ink, never the faint outline
    const plain = metronomePrize(60, null, true);
    expect(count(plain.pixels, C.lock)).toBe(0);
    expect(count(plain.pixels, C.umberDark)).toBeGreaterThan(0);
  });
});

describe('the final barline prize', () => {
  it('ft_1_67 rule 8 is a thin and a thick line as tall as the clef, an outline before it is won and in its medal once won', () => {
    const empty = barlinePrize(null);
    expect(empty.height).toBe(CLEF_PRIZE_ROWS);
    expect(count(empty.pixels, C.lock)).toBeGreaterThan(0);
    expect(count(empty.pixels, C.silver)).toBe(0);
    const silver = barlinePrize('silver');
    expect(count(silver.pixels, C.silver)).toBeGreaterThan(0);
    expect(count(silver.pixels, C.lock)).toBe(0);
    // the thick line has more fill than the thin one: three columns against one
    const fillAt = (x: number) => Array.from({ length: silver.height }, (_, y) => silver.pixels[y * silver.width + x]).filter((p) => p === C.silver).length;
    expect(fillAt(2)).toBeGreaterThan(0);
    expect(fillAt(4) + fillAt(5) + fillAt(6)).toBe(3 * fillAt(2));
  });
});

describe('the medal chip under a setting', () => {
  it('ft_1_67.AC4 keeps the setting\'s picture and puts the medal under it, its place written in ink so one ink still tells them apart', () => {
    const base = fromAscii(['ww', 'ww'], { w: C.white, '.': C.clear });
    const gold = medalValueIcon(base, 'gold');
    expect([gold.width, gold.height]).toEqual([7, 10]);
    expect(count(gold.pixels, C.white)).toBe(4);
    expect(count(gold.pixels, C.gold)).toBeGreaterThan(0);
    expect(count(medalValueIcon(base, 'silver').pixels, C.silver)).toBeGreaterThan(0);
    expect(count(medalValueIcon(base, 'bronze').pixels, C.orangeDark)).toBeGreaterThan(0);
    const inked = (['gold', 'silver', 'bronze'] as const).map((m) => tinted(medalChip(m), C.honey).pixels.join());
    expect(new Set(inked).size).toBe(3);
  });
});
