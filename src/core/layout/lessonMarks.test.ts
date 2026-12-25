// Covers ft_1_39.AC3.
import { describe, expect, it } from 'vitest';
import { markPieces, markSides } from './lessonMarks';

describe('where the step marks of a lesson go (ft_1_39)', () => {
  it('a mark whose label would touch the previous one goes under the staff, so no two labels cross', () => {
    // C D E F: whole, whole, half; each label wider than its bracket
    const sides = markSides([{ from: 10, to: 30, width: 34 }, { from: 30, to: 50, width: 34 }, { from: 50, to: 70, width: 30 }]);
    expect(sides).toEqual(['above', 'below', 'above']);
  });

  it('marks with room between their labels all stay above the staff', () => {
    expect(markSides([{ from: 0, to: 20, width: 20 }, { from: 60, to: 80, width: 20 }])).toEqual(['above', 'above']);
  });

  it('a chord\'s two thirds share a note: labels narrower than their brackets still go one above and one under the staff', () => {
    const thirds = [{ from: 0, to: 42, width: 24 }, { from: 38, to: 80, width: 24 }];
    expect(markSides(thirds, true)).toEqual(['above', 'below']);
    expect(markSides(thirds)).toEqual(['above', 'above']);
  });

  it('compares a mark with the last label above, not with one put under the staff', () => {
    const sides = markSides([{ from: 0, to: 20, width: 30 }, { from: 20, to: 40, width: 30 }, { from: 40, to: 60, width: 30 }, { from: 60, to: 80, width: 30 }]);
    expect(sides).toEqual(['above', 'below', 'above', 'below']);
  });

  it('marks on another line of music do not crowd each other, and one said to stand under the staff takes no room over it', () => {
    expect(markSides([{ from: 60, to: 80, width: 20 }, { from: 0, to: 20, width: 20, line: 1 }])).toEqual(['above', 'above']);
    expect(markSides([{ from: 0, to: 20, width: 20, under: true }, { from: 0, to: 80, width: 60 }])).toEqual(['below', 'above']);
  });
});

describe('a mark over two lines of music', () => {
  const notes = [0, 1, 2, 3, 4].map((index) => ({ index, system: index < 2 ? 0 : 1 }));
  it('has a stretch on each line, each by the notes of its own line, and its name on the longer', () => {
    expect(markPieces(notes, 1, 4).map(({ a, b, named }) => [a.index, b.index, named])).toEqual([[1, 1, false], [2, 4, true]]);
    expect(markPieces(notes, 0, 1).map(({ a, b, named }) => [a.index, b.index, named])).toEqual([[0, 1, true]]);
    expect(markPieces(notes, 3, 9)).toEqual([]);
    // each page turned to says the name
    expect(markPieces(notes, 1, 4, (system) => system).map(({ named }) => named)).toEqual([true, true]);
  });
});
