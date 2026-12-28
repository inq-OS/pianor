// Covers ft_1_83.AC1: whether the student keeps the form while bars are traded: comes in in their first bar, ends on a note of
// the chord that sounds, and leaves the other's bars to the other.
import { describe, expect, it } from 'vitest';
import { endKey, formHeld, formOf, FORM_RULES, landsAfter, writtenEnd, type FormKey } from './form';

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

  it('ft_1_83.AC1 the first key may come a beat early and no earlier, and none in the first bar is late', () => {
    expect(first(keys([3.8, C]))).toBe('kept');
    expect(first(keys([3.7, C], [4, C]))).toBe('over');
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

  it('ft_1_83.AC1 a last note a moment ahead of the bar line may belong to the chord there, one half a beat ahead not', () => {
    expect(first(keys([4, C], [6.96, 71]))).toBe('kept');
    expect(first(keys([4, C], [6.875, 71]))).toBe('off');
  });

  it('ft_1_83.AC1 the key an answer is judged by is its last one, on the next beat too', () => {
    expect(endKey(keys([4, C], [7.5, G], [8, 62], [9.5, C]), 0, song)).toEqual({ at: 8, midi: 62 });
    expect(endKey(keys([9.5, C]), 0, song)).toBeUndefined();
  });

  it('ft_1_83.AC1 a key in the other\'s bars runs over, until a beat before the next turn; before the first answer too', () => {
    expect(first(keys([4, C], [7, G], [9.5, C]))).toBe('over');
    expect(first(keys([4, C], [7, G], [11.8, C]))).toBe('kept');
    expect(first(keys([4, C], [7, G], [11.7, C]))).toBe('over');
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

  it('ft_1_83.AC1 after the end only the next beat still belongs to the last answer; a key past it takes nothing away', () => {
    expect(landsAfter(32.24, 32, 4)).toBe(true);
    expect(landsAfter(32.25, 32, 4)).toBe(false);
  });

  it('ft_1_83.AC1 the end is marked where it stands on the staff, never an earlier note of the same key', () => {
    const line = [{ midi: 69, tick: 0 }, { midi: 71, tick: 3840 }, { midi: 69, tick: 7200 }];
    expect(writtenEnd(line, { midi: 69 }, 7290, 240)).toBe(2);
    // pressed a moment before the bar line, it was not written
    expect(writtenEnd(line.slice(0, 2), { midi: 69 }, 7600, 240)).toBe(-1);
    expect(writtenEnd(line, { midi: 69 }, 7680, 240)).toBe(-1);
    // nor where the same key was played an eighth or a sixteenth before
    expect(writtenEnd([{ midi: 69, tick: 7440 }], { midi: 69 }, 7641, 240)).toBe(-1);
    expect(writtenEnd([{ midi: 69, tick: 7560 }], { midi: 69 }, 7640, 120)).toBe(-1);
  });

  it('ft_1_83.AC1 a round is held with all answers but one', () => {
    expect(FORM_RULES.need).toBe(3);
    expect(formHeld(['kept', 'off', 'kept', 'kept'])).toBe(true);
    expect(formHeld(['kept', 'off', 'late', 'kept'])).toBe(false);
  });
});
