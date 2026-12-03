import { describe, expect, it } from 'vitest';
import { fingerView } from './fingerMarks';

const chords = [
  [{ midi: 60, finger: 1 }, { midi: 64, finger: 3 }, { midi: 67, finger: 5 }],
  [{ midi: 60, finger: 1 }, { midi: 65, finger: 2 }, { midi: 69, finger: 5 }],
  [{ midi: 62, finger: 1 }, { midi: 67, finger: 2 }, { midi: 71, finger: 5 }],
];

describe('finger marks (ft_1_44 preview)', () => {
  it('shows only the chords up to the focus, the newest bright and older ones fainter', () => {
    const view = fingerView(chords, 3);
    expect(view.marks).toHaveLength(9);
    const bright = (c: number) => view.marks.find((m) => m.chord === c)!.opacity;
    expect(bright(3)).toBe(1);
    expect(bright(2)).toBeLessThan(1);
    expect(bright(1)).toBeLessThan(bright(2));
    expect(fingerView(chords, 1).marks.every((m) => m.opacity === 1)).toBe(true);
  });

  it('ties the same finger in neighbouring chords, none from a chord not shown yet', () => {
    expect(fingerView(chords, 1).ties).toHaveLength(0);
    const ties = fingerView(chords, 3).ties;
    expect(ties).toHaveLength(5);
    expect(ties.every((t) => t.to.chord === t.from.chord + 1)).toBe(true);
  });

  it('draws no tie across a jump of more than a fourth', () => {
    const view = fingerView([[{ midi: 60, finger: 1 }], [{ midi: 69, finger: 1 }]], 2);
    expect(view.ties).toHaveLength(0);
  });

  it('puts a mark in the middle slot of five on a white key and of three on a black key', () => {
    const view = fingerView([[{ midi: 60, finger: 1 }, { midi: 61, finger: 2 }]], 1);
    expect(view.marks.map((m) => [m.slot, m.slotCount])).toEqual([[2, 5], [1, 3]]);
  });

  it('keeps a chosen slot inside the key', () => {
    expect(fingerView([[{ midi: 61, finger: 2, slot: 9 }]], 1).marks[0]!.slot).toBe(2);
  });
});
