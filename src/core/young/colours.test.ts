// Covers ft_1_61.AC8 (the colour sets: a colour per letter, the colour-blind set a shape per letter too).
import { describe, expect, it } from 'vitest';
import { LETTERS, noteColour, whiteKeyLetter } from './colours';

describe('the young player\'s note colours (ft_1_61)', () => {
  it('ft_1_61.AC8 each set gives every letter a colour of its own', () => {
    for (const set of ['classroom', 'blind'] as const) expect(new Set(LETTERS.map((l) => noteColour(l, set).fill)).size).toBe(7);
  });

  it('ft_1_61.AC8 the colour-blind set gives every letter a shape of its own; the classroom set draws them round', () => {
    expect(new Set(LETTERS.map((l) => noteColour(l, 'blind').shape)).size).toBe(7);
    expect(LETTERS.every((l) => noteColour(l, 'classroom').shape === 'circle')).toBe(true);
  });

  it('ft_1_61.AC8 the letter\'s ink stands out from its fill', () => {
    const lum = (c: number) => 0.2126 * ((c >> 16) & 255) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255);
    for (const set of ['classroom', 'blind'] as const) {
      for (const l of LETTERS) {
        const { fill, ink } = noteColour(l, set);
        expect(Math.abs(lum(fill) - lum(ink)), `${set} ${l}`).toBeGreaterThan(60);
      }
    }
  });

  it('a white key has its letter in every octave; a black key none', () => {
    expect([60, 62, 64, 65, 67, 69, 71, 72, 48].map(whiteKeyLetter)).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C', 'C']);
    expect([61, 63, 66, 68, 70].map(whiteKeyLetter)).toEqual([null, null, null, null, null]);
  });
});
