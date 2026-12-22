// Covers ft_1_59.AC4: the fit on the books accepted only where it orders every held-out book.
import { describe, expect, it } from 'vitest';
import { acceptance, ACCEPT_MIN_PAIRS, ACCEPT_WAIVED, firstHalf } from './fitAcceptance';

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

  it('ft_1_59.AC4 a book the fit orders a hair below today passes, one it clearly orders worse fails', () => {
    // today's weights go by feature 1 and order both books perfectly; the third book pulls the fit to feature 0, which has neighbours swapped in one book and runs backwards in the other
    const by = (name: string, first: (i: number) => number) => Array.from({ length: 40 }, (_, i) => ({ book: name, label: i + 1, x: [first(i), i / 100], count: -i }));
    const pull = Array.from({ length: 40 }, (_, i) => ({ book: 'pull', label: i + 1, x: [i, 0], count: -i }));
    const passes = (first: (i: number) => number) => acceptance([...by('tried', first), ...pull], [0, 1], { pull: 0.001 }).rows.find((r) => r.book === 'tried')!;
    const hair = passes((i) => (i === 8 ? 9 : i === 9 ? 8 : i));
    expect(hair.half.fitted).toBeLessThan(hair.half.today);
    expect(hair.passes).toBe(true);
    expect(passes((i) => (i % 4 < 2 ? i + 2 : i - 2) + (i % 7)).passes).toBe(false);
  });

  it('ft_1_59.AC4 waives the floor and the margin over counting notes only for a book named in ACCEPT_WAIVED, which must still be ordered no worse than today', () => {
    const waived = Object.keys(ACCEPT_WAIVED)[0]!;
    expect(ACCEPT_WAIVED[waived]).toMatch(/\w/);
    // the waived book is ordered by the note count alone; feature 1 runs backwards on it, so today's even weights tie it
    const byNotes = Array.from({ length: 40 }, (_, i) => ({ book: waived, label: i + 1, x: [i, 40 - i], count: i }));
    const clear = book('b', 40).map((i) => ({ ...i, count: -i.count }));
    const result = acceptance([...byNotes, ...clear], [0.5, 0.5], { pull: 0.1 });
    const row = result.rows.find((r) => r.book === waived)!;
    expect(row.waived).toBe(true);
    expect(row.passes).toBe(true);
    expect(result.accepted).toBe(true);
    // the same book under another name is not waived
    const other = acceptance([...byNotes.map((i) => ({ ...i, book: 'z' })), ...clear], [0.5, 0.5], { pull: 0.1 });
    expect(other.failed).toEqual(['z']);
  });

  it('ft_1_59.AC4 still refuses a waived book that the fit orders worse than today', () => {
    const waived = Object.keys(ACCEPT_WAIVED)[0]!;
    // today's weights order the waived book perfectly by feature 1; the other book pulls all the weight to feature 0, which runs backwards here
    const items = [...Array.from({ length: 40 }, (_, i) => ({ book: waived, label: i + 1, x: [40 - i, i], count: i })), ...Array.from({ length: 40 }, (_, i) => ({ book: 'b', label: i + 1, x: [i, 40 - i], count: -i }))];
    const result = acceptance(items, [0, 1], { pull: 0.01 });
    expect(result.failed).toContain(waived);
  });
});
