// Covers ft_1_44.AC1, ft_1_44.AC2, ft_1_44.AC3 (the marks laid out on the drawn keyboard, as the lesson screen and the studio draw them).
import { describe, expect, it } from 'vitest';
import { fingerView } from './fingerMarks';
import { lessonKeyRange, lessonKeys } from './lessonKeys';

const chords = [
  [{ midi: 60, finger: 1 }, { midi: 64, finger: 3 }, { midi: 67, finger: 5 }],
  [{ midi: 60, finger: 1 }, { midi: 65, finger: 2 }, { midi: 69, finger: 5 }],
  [{ midi: 62, finger: 1 }, { midi: 67, finger: 2 }, { midi: 71, finger: 5 }],
];
const box = { x: 10, y: 100, w: 300, h: 60 };

describe('the keyboard and its finger marks, laid out (ft_1_44 rule 9)', () => {
  it('the range is C3 to C5, widened to every mark of the lesson so none falls off', () => {
    expect(lessonKeyRange(chords)).toEqual({ low: 48, high: 72 });
    expect(lessonKeyRange([[{ midi: 40, finger: 1 }], [{ midi: 85, finger: 5 }]])).toEqual({ low: 40, high: 86 });
  });

  it('white keys fill the box side by side; a black key sits over the join, shorter', () => {
    const laid = lessonKeys(fingerView(chords, 1), { low: 48, high: 72 }, box);
    const whites = laid.keys.filter((k) => !k.black);
    expect(whites).toHaveLength(15);
    expect(whites[0]!.x).toBe(box.x);
    expect(whites.at(-1)!.x + whites.at(-1)!.w).toBeCloseTo(box.x + box.w);
    const cSharp = laid.keys.find((k) => k.midi === 61)!;
    const c = laid.keys.find((k) => k.midi === 60)!;
    expect(cSharp.black).toBe(true);
    expect(cSharp.h).toBeLessThan(c.h);
    expect(cSharp.x).toBeGreaterThan(c.x);
    expect(cSharp.x).toBeLessThan(c.x + c.w);
  });

  it('ft_1_44.AC1 two marks of different steps on one key stand at different depths along it and do not overlap', () => {
    const laid = lessonKeys(fingerView(chords, 2), { low: 48, high: 72 }, box);
    const onC = laid.marks.filter((m) => m.midi === 60);
    expect(onC).toHaveLength(2);
    const [a, b] = onC as [typeof onC[0], typeof onC[0]];
    expect(a.x).toBe(b.x);
    expect(Math.abs(a.y - b.y)).toBeGreaterThanOrEqual(a.r + b.r);
    // every mark stays on its key
    for (const m of laid.marks) {
      const key = laid.keys.find((k) => k.midi === m.midi)!;
      expect(m.y - m.r).toBeGreaterThanOrEqual(key.y);
      expect(m.y + m.r).toBeLessThanOrEqual(key.y + key.h);
    }
  });

  it('ft_1_44.AC2 a mark carries the opacity of its step\'s age, and the step in focus is marked', () => {
    const laid = lessonKeys(fingerView(chords, 3), { low: 48, high: 72 }, box);
    expect(laid.marks.filter((m) => m.focus).map((m) => m.midi)).toEqual([62, 67, 71]);
    expect(laid.marks.find((m) => m.chord === 1)!.opacity).toBe(0.5);
    expect(laid.step).toBe(3);
  });

  it('ft_1_44.AC3 a tie runs from a finger\'s mark to the same finger\'s next one; a finger that stays is ringed', () => {
    const laid = lessonKeys(fingerView(chords, 2), { low: 48, high: 72 }, box);
    const five = laid.ties.find((t) => t.finger === 5)!;
    const from = laid.marks.find((m) => m.chord === 1 && m.finger === 5)!, to = laid.marks.find((m) => m.chord === 2 && m.finger === 5)!;
    expect([five.x1, five.y1, five.x2, five.y2]).toEqual([from.x, from.y, to.x, to.y]);
    expect(laid.marks.filter((m) => m.ring).map((m) => [m.midi, m.finger, m.chord])).toEqual([[60, 1, 2]]);
  });

  it('a mark off the range is not laid on a key but named at that edge by its finger', () => {
    const laid = lessonKeys(fingerView([[{ midi: 40, finger: 1 }, { midi: 60, finger: 3 }, { midi: 80, finger: 5 }]], 1), { low: 48, high: 72 }, box);
    expect(laid.marks.map((m) => m.midi)).toEqual([60]);
    expect(laid.off).toEqual({ below: [1], above: [5] });
  });
});
