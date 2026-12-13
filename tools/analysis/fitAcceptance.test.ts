// Covers ft_1_59.AC4: the fit on the books accepted only where it orders every held-out book.
import { describe, expect, it } from 'vitest';
import { acceptance, ACCEPT_MIN_PAIRS, firstHalf } from './fitAcceptance';

/** A book of `n` pieces whose feature 0 grows with the page and feature 1 runs backwards (noise), the note count growing too. */
const book = (name: string, n: number, flip = false) =>
  Array.from({ length: n }, (_, i) => ({ book: name, label: i + 1, x: flip ? [n - i, i] : [i, n - i], count: flip ? n - i : i }));

describe('the acceptance of the fit on page order (ft_1_59 slice 2, program-difficulty 4.4)', () => {
  it('ft_1_59.AC4 tests each book on its first half: the pieces up to the middle of its numbers', () => {
    expect(firstHalf(book('a', 9)).map((i) => i.label)).toEqual([1, 2, 3, 4, 5]);
    expect(firstHalf([...book('a', 4), ...book('b', 6)]).map((i) => `${i.book}${i.label}`)).toEqual(['a1', 'a2', 'b1', 'b2', 'b3']);
  });

  it('ft_1_59.AC4 accepts weights that order the first half of every held-out book as the rule of 4.4 asks', () => {
    // a note count that runs backwards, so the fit beats it by far
    const items = [...book('a', 40), ...book('b', 40)].map((i) => ({ ...i, count: -i.count }));
    const result = acceptance(items, [0.5, 0.5], { pull: 0.1 });
    expect(result.accepted).toBe(true);
    expect(result.rows.map((r) => [r.book, r.passes, r.decides])).toEqual([['a', true, true], ['b', true, true]]);
    expect(result.rows[0]!.half.fitted).toBe(1);
    expect(result.failed).toEqual([]);
  });

  it('ft_1_59.AC4 refuses the fit when one held-out book is ordered no better than counting notes, and names that book', () => {
    const items = [...book('a', 40), ...book('b', 40)];
    const result = acceptance(items, [0.5, 0.5], { pull: 0.1 });
    expect(result.accepted).toBe(false);
    expect(result.failed).toEqual(['a', 'b']);
  });

  it('ft_1_59.AC4 lets a book too short to tell (fewer first-half pairs than the floor) report without deciding', () => {
    const items = [...book('a', 40), ...book('b', 40), ...book('tiny', 6, true)].map((i) => ({ ...i, count: -i.count }));
    const result = acceptance(items, [0.5, 0.5], { pull: 0.1 });
    const tiny = result.rows.find((r) => r.book === 'tiny')!;
    expect(tiny.half.pairs).toBeLessThan(ACCEPT_MIN_PAIRS);
    expect(tiny.decides).toBe(false);
    expect(result.accepted).toBe(true);
  });
});
