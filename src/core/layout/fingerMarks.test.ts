import { describe, expect, it } from 'vitest';
import { fingerView, type FingerPlacement, keyboardRangeFor, marksOffKeyboard, handSpan } from './fingerMarks';

const chords = [
  [{ midi: 60, finger: 1 }, { midi: 64, finger: 3 }, { midi: 67, finger: 5 }],
  [{ midi: 60, finger: 1 }, { midi: 65, finger: 2 }, { midi: 69, finger: 5 }],
  [{ midi: 62, finger: 1 }, { midi: 67, finger: 2 }, { midi: 71, finger: 5 }],
];

describe('finger marks (ft_1_44)', () => {
  it('ft_1_44.AC2 shows only the chords up to the focus, the newest bright and older ones fainter', () => {
    const view = fingerView(chords, 3);
    expect(view.marks).toHaveLength(9);
    const bright = (c: number) => view.marks.find((m) => m.chord === c)!.opacity;
    expect(bright(3)).toBe(1);
    expect(bright(2)).toBeLessThan(1);
    expect(bright(1)).toBeLessThan(bright(2));
    const four = [...chords, chords[0]!];
    expect([3, 4].map((n) => fingerView(four, n).marks.filter((m) => m.chord === 1)[0]!.opacity)).toEqual([0.5, 0.35]);
    expect(fingerView(chords, 3).marks.find((m) => m.chord === 2)!.opacity).toBe(0.7);
    expect(fingerView(chords, 1).marks.every((m) => m.opacity === 1)).toBe(true);
  });

  it('ft_1_44.AC3 ties the same finger in neighbouring chords, none from a chord not shown yet', () => {
    expect(fingerView(chords, 1).ties).toHaveLength(0);
    const ties = fingerView(chords, 3).ties;
    expect(ties).toHaveLength(4);
    expect(ties.every((t) => t.to.chord === t.from.chord + 1)).toBe(true);
  });

  it('draws no tie across a jump of more than a fourth', () => {
    const view = fingerView([[{ midi: 60, finger: 1 }], [{ midi: 69, finger: 1 }]], 2);
    expect(view.ties).toHaveLength(0);
  });

  it('puts a mark in the front slot of five on a white key and of three on a black key', () => {
    const view = fingerView([[{ midi: 60, finger: 1 }, { midi: 61, finger: 2 }]], 1);
    expect(view.marks.map((m) => [m.slot, m.slotCount])).toEqual([[0, 5], [0, 3]]);
  });

  it('ft_1_44.AC1 puts marks of different chords on one key in different slots', () => {
    const view = fingerView(chords, 2);
    const onC = view.marks.filter((m) => m.midi === 60);
    expect(onC).toHaveLength(2);
    expect(new Set(onC.map((m) => m.slot)).size).toBe(2);
  });

  it('keeps a chosen slot inside the key', () => {
    expect(fingerView([[{ midi: 61, finger: 2, slot: 9 }]], 1).marks[0]!.slot).toBe(2);
  });

  it('shows C4 and an octave each way by default, as much as the marks need in auto, and the range asked for by hand', () => {
    expect(keyboardRangeFor(chords, 'default')).toEqual({ low: 48, high: 72 });
    expect(keyboardRangeFor(chords, 'auto')).toEqual({ low: 59, high: 72 });
    expect(keyboardRangeFor([[{ midi: 76, finger: 5 }]], 'default')).toEqual({ low: 48, high: 72 });
    expect(keyboardRangeFor(chords, { low: 36, high: 96 })).toEqual({ low: 36, high: 96 });
  });

  it('names the marks that fall off the keyboard, each side', () => {
    const marks = fingerView([[{ midi: 40, finger: 1 }, { midi: 60, finger: 3 }, { midi: 76, finger: 5 }]], 1).marks;
    const off = marksOffKeyboard(marks, { low: 48, high: 72 });
    expect(off.below.map((m) => m.finger)).toEqual([1]);
    expect(off.above.map((m) => m.finger)).toEqual([5]);
  });

  it('spans the hand over the keys of the newest chord only', () => {
    expect(handSpan(fingerView(chords, 2))).toEqual({ low: 60, high: 69 });
    expect(handSpan(fingerView(chords, 3))).toEqual({ low: 62, high: 71 });
    expect(handSpan(fingerView([], 1))).toBeNull();
  });

  it('ft_1_44.AC2 draws earlier chords at full strength in add mode and not at all in replace mode', () => {
    expect(fingerView(chords, 3, 'add').marks.every((m) => m.opacity === 1)).toBe(true);
    expect(fingerView(chords, 3, 'add').marks).toHaveLength(9);
    const replaced = fingerView(chords, 3, 'replace');
    expect(replaced.marks.map((m) => m.chord)).toEqual([3, 3, 3]);
    expect(replaced.ties).toEqual([]);
    expect(replaced.step).toBe(3);
  });

  it('ft_1_44.AC3 shows a ring, not a tie, for a finger that stays on its key', () => {
    const view = fingerView(chords, 2);
    expect(view.rings.map((m) => [m.finger, m.midi])).toEqual([[1, 60]]);
    expect(view.ties.map((t) => t.finger)).toEqual([5]);
  });

  it('ft_1_44.AC3 ties only the same finger of the same hand', () => {
    const two: FingerPlacement[][] = [[{ midi: 60, finger: 1, hand: 'L' }], [{ midi: 62, finger: 1, hand: 'R' }]];
    expect(fingerView(two, 2).ties).toHaveLength(0);
    const same: FingerPlacement[][] = [[{ midi: 60, finger: 1, hand: 'L' }], [{ midi: 62, finger: 1, hand: 'L' }]];
    expect(fingerView(same, 2).ties).toHaveLength(1);
  });
});
