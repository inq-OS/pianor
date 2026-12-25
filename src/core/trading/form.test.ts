// Covers ft_1_83.AC1: whether the student keeps the form while bars are traded: comes in in their first bar, ends on a note of
// the chord that sounds, and leaves the other's bars to the other.
import { describe, expect, it } from 'vitest';
import { formHeld, formOf, FORM_RULES, type FormKey } from './form';

/** Chords by the bar: C in the even ones, G in the odd ones; four beats a bar. */
const song = { beats: 4, tonesAt: (at: number) => (Math.floor(at) % 2 === 0 ? [0, 4, 7] : [7, 11, 2]) };
const C = 60, G = 67;
const keys = (...all: [number, number][]): FormKey[] => all.map(([at, midi]) => ({ at, midi }));
/** The first answer is bars 4 to 7, the second 12 to 15. */
const first = (played: FormKey[], at = 32) => formOf(played, 0, at, song);

describe('keeping the form of a trade (ft_1_83)', () => {
  it('ft_1_83.AC1 an answer that begins in its first bar and ends on a note of the chord keeps the form, however few notes it has', () => {
    expect(first(keys([4.5, 61], [5, 62], [7.5, G]))).toBe('kept');
    expect(first(keys([4, C]))).toBe('kept');
  });

  it('ft_1_83.AC1 the first key may come half a beat early, and none in the first bar is late', () => {
    expect(first(keys([3.9, C]))).toBe('kept');
    expect(first(keys([5, G]))).toBe('late');
    expect(first([])).toBe('late');
  });

  it('ft_1_83.AC1 an end on the first beat of the other\'s bars belongs to the answer, and is heard over the chord there', () => {
    expect(first(keys([4, C], [8, C]))).toBe('kept');
    expect(first(keys([4, C], [8, 62]))).toBe('off');
  });

  it('ft_1_83.AC1 a last note outside the chord is off, one on the way is not', () => {
    expect(first(keys([4, C], [6, 61], [7, G]))).toBe('kept');
    expect(first(keys([4, C], [7.5, 60]))).toBe('off');
  });

  it('ft_1_83.AC1 a key in the other\'s bars runs over, until half a beat before the next turn; before the first answer too', () => {
    expect(first(keys([4, C], [7, G], [9.5, C]))).toBe('over');
    expect(first(keys([4, C], [7, G], [11.9, C]))).toBe('kept');
    expect(first(keys([1, C], [4, C]))).toBe('over');
    expect(formOf(keys([4, C], [9.5, C], [12, C]), 1, 32, song)).toBe('kept');
  });

  it('ft_1_83.AC1 nothing is said of an answer before it is over, but that nobody came in', () => {
    expect(first(keys([4, C]), 7.5)).toBe('open');
    expect(first(keys([4, C]), 8.1)).toBe('open');
    expect(first(keys([4, C]), 8.25)).toBe('kept');
    expect(first([], 4.9)).toBe('open');
    expect(first([], 5)).toBe('late');
    // what was kept is lost again by playing into the other's bars
    expect(first(keys([4, C], [9, C]), 9.1)).toBe('over');
  });

  it('ft_1_83.AC1 a round is held with all answers but one', () => {
    expect(FORM_RULES.need).toBe(3);
    expect(formHeld(['kept', 'off', 'kept', 'kept'])).toBe(true);
    expect(formHeld(['kept', 'off', 'late', 'kept'])).toBe(false);
  });
});
