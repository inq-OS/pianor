// Covers core_21.AC37: how alike the made pairs and the books' phrases are, measure by measure.
import { describe, expect, it } from 'vitest';
import { chartFromAbc as chart } from '../../tests/helpers/charts';
import { LIKENESS_MEASURES, likeness, overlapOf, phraseNumbers, renderLikeness } from './likeness';

describe('how alike two sets of phrases are (core_21 rule 35)', () => {
  it('core_21.AC37 two spreads that match overlap in full, two apart not at all', () => {
    expect(overlapOf([1, 2, 3, 4], [1, 2, 3, 4])).toBeCloseTo(1);
    expect(overlapOf([0, 0, 0], [10, 10, 10])).toBe(0);
    expect(overlapOf([0, 0], [0, 0])).toBe(1);
  });

  it('core_21.AC37 a phrase is read as its notes a bar, range, last note, note lengths and moves', () => {
    const n = phraseNumbers(chart('C2 E2|C D E F'));
    expect(n.notesPerBar).toEqual([3]);
    expect(n.range).toEqual([5]);
    expect(n.lastNote).toEqual([1]);
    // two halves and four quarters
    expect(n.lengths.filter((x) => x > 0).map((x) => Math.round(x * 100)).sort()).toEqual([33, 67]);
    expect(n.lengths.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });

  it('core_21.AC37 a note tied on is one note as long as both, not a second one', () => {
    const n = phraseNumbers(chart('C4-|C4'));
    expect(n.lastNote).toEqual([8]);
    expect(n.notesPerBar).toEqual([0.5]);
    expect(n.moves.every((m) => m === 0)).toBe(true);
  });

  it('core_21.AC37 a set like the books stays inside the books\' own halves; one of long notes only falls out on the lengths', () => {
    const books = Array.from({ length: 24 }, (_, i) => phraseNumbers(chart(i % 2 ? 'C D E F|G F E D' : i % 4 ? 'C2 E2|D2 C2' : 'C/D/E/F/ G2|E D C2')));
    const same = likeness(books, books, 1);
    for (const row of same) expect(row.overlap).toBeGreaterThanOrEqual(row.books[0] - 0.05);
    const long = Array.from({ length: 24 }, () => phraseNumbers(chart('C4|D4')));
    const lengths = likeness(books, long, 1).find((r) => r.measure === 'lengths')!;
    expect(lengths.overlap).toBeLessThan(lengths.books[0]);
    expect(renderLikeness(same).split('\n')).toHaveLength(2 + LIKENESS_MEASURES.length);
    expect(likeness(books, long, 1)).toEqual(likeness(books, long, 1));
  });
});
