import { describe, expect, it } from 'vitest';
import { BRASS_NOTE, paintBrassNote } from './brassNote';

describe('the brass sixteenth note on the tucked map (ft_1_62 rule 5)', () => {
  const note = paintBrassNote();
  const at = (x: number, y: number): number => note.pixels[y * note.width + x]!;
  const rows = (from: number, to: number, from2: number, to2: number): number[] => {
    const out: number[] = [];
    for (let y = from; y < to; y++) for (let x = from2; x < to2; x++) out.push(at(x, y));
    return out;
  };

  it('is painted in the totem brass and its outline only', () => {
    expect(note.width).toBe(BRASS_NOTE.w);
    expect(note.height).toBe(BRASS_NOTE.h);
    expect(new Set(note.pixels)).toEqual(new Set([0, 1, 13, 14, 15]));
  });

  it('has its head on the bottom rows round its foot, a stem up and two flags out to the right at the top', () => {
    expect(at(BRASS_NOTE.foot, BRASS_NOTE.h - 6)).not.toBe(0);
    // the flags: brass right of the stem in the top third, none left of the head
    expect(rows(2, 12, BRASS_NOTE.foot + 5, BRASS_NOTE.w).some((p) => p >= 13)).toBe(true);
    expect(rows(0, 12, 0, BRASS_NOTE.foot - 1).every((p) => p === 0)).toBe(true);
  });
});
