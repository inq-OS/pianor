import { describe, expect, it } from 'vitest';
import type { BackingKey } from '../backing/degree';
import { chordText } from '../backing/chordNames';
import { chordOf, fitOf } from './ownChords';

const cMajor: BackingKey = { fifths: 0, mode: 'major' }, aMinor: BackingKey = { fifths: 0, mode: 'minor' };
const named = (key: BackingKey, keys: number[], tune: number[] = []) => {
  const chord = chordOf(key, keys, tune);
  return chord?.name ? chordText(key, chord.name, 'B') : null;
};

describe("the chord a student's left hand gives the band (ft_1_83 rule 7, step 4)", () => {
  it('ft_1_83.AC9 is the chord its keys make, from whichever of them lies lowest', () => {
    expect(named(cMajor, [48, 52, 55])).toBe('C');
    expect(named(cMajor, [52, 55, 60])).toBe('C');
    expect(named(cMajor, [43, 53, 59, 62])).toBe('G7');
    // the same four keys over another lowest one
    expect(named(cMajor, [45, 48, 52, 55])).toBe('Am7');
    expect(named(cMajor, [48, 52, 55, 57])).toBe('C6');
    // off the key too
    expect(named(cMajor, [50, 54, 57])).toBe('D');
  });

  it("ft_1_83.AC9 one key stands for the key's own chord on it, two for the one that has both", () => {
    expect(named(cMajor, [53])).toBe('F');
    expect(named(cMajor, [50])).toBe('Dm');
    expect(named(cMajor, [48, 52])).toBe('C');
    expect(named(cMajor, [55, 59])).toBe('G');
    // the lowest two of a seventh
    expect(named(cMajor, [55, 65])).toBe('G7');
  });

  it("ft_1_83.AC9 of two chords on one key it is the one the tune's note belongs to", () => {
    expect(named(cMajor, [55], [65])).toBe('G7');
    expect(named(cMajor, [55], [67])).toBe('G');
    // the fifth step of a minor key: major where the raised seventh sounds, minor where the scale's own does
    expect(named(aMinor, [52], [68])).toBe('E');
    expect(named(aMinor, [52], [67])).toBe('Em');
    expect(named(aMinor, [52])).toBe('E');
  });

  it('ft_1_83.AC9 keys that make no chord known are taken as they are, and none is refused', () => {
    expect(chordOf(cMajor, [48, 49, 50], [])).toMatchObject({ root: 0, tones: [0, 1, 2], name: null });
    expect(chordOf(cMajor, [], [])).toBeNull();
  });

  it('ft_1_83.AC10 a chord fits where the tune rests on its notes, rubs where it lies a half step off one, and is open between', () => {
    const chord = (keys: number[]) => chordOf(cMajor, keys, [])!;
    expect(fitOf(chord([48, 52, 55]), [64])).toBe('fits');
    expect(fitOf(chord([48, 52, 55]), [64, 67])).toBe('fits');
    expect(fitOf(chord([43, 47, 50]), [72])).toBe('rubs');
    expect(fitOf(chord([48, 52, 55]), [69])).toBe('open');
    // one that rubs is heard over one that fits
    expect(fitOf(chord([48, 52, 55]), [64, 65])).toBe('rubs');
    // the chord's own half step is no rub
    expect(fitOf(chord([48, 52, 55, 59]), [72, 71])).toBe('fits');
    expect(fitOf(chord([48, 52, 55]), [])).toBe('open');
  });
});
