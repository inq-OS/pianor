import { describe, expect, it } from 'vitest';
import czerny from '../../../content/books/czerny-op599.json';
import { chapterKey, bookSubtitleKey, bookTitleKey, chaptersOf, loadOriginalBook, nextNumber, numberSpreads, remarkKey, spreadOf, type HeldNumber } from './originalBook';
import { isStringKey } from '../text/strings';

const synthetic = (over: object = {}) => ({ schemaVersion: 1, id: 'b', composer: 'C', opus: 'Op. 1', numbers: 14, chapters: [{ id: 'one', from: 1 }, { id: 'two', from: 12 }], remarks: [], ...over });

describe('an old teaching book (ft_1_59)', () => {
  it('ft_1_59.AC9: every chapter starts a new spread, five numbers to a page, every number once and in print order', () => {
    const book = loadOriginalBook(synthetic());
    expect(numberSpreads(book).map((s) => [s.chapter.id, s.begins, s.left, s.right])).toEqual([
      ['one', true, [1, 2, 3, 4, 5], [6, 7, 8, 9, 10]],
      ['one', false, [11], []],
      ['two', true, [12, 13, 14], []],
    ]);
    expect([1, 10, 11, 14, 99].map((n) => spreadOf(book, n))).toEqual([1, 1, 2, 3, 0]);
  });

  it('ft_1_59.AC9: the shipped book has all its hundred numbers, and every word of it has a string', () => {
    const book = loadOriginalBook(czerny);
    expect(numberSpreads(book).flatMap((s) => [...s.left, ...s.right])).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    const keys = [bookTitleKey(book.id), bookSubtitleKey(book.id), ...chaptersOf(book).map((c) => chapterKey(book.id, c.id)), ...book.remarks.map((r) => remarkKey(book.id, r.id))];
    expect(keys.filter((k) => !isStringKey(k))).toEqual([]);
  });

  it('refuses chapters out of order, past the book or not from number 1, and a remark on a number it has not', () => {
    for (const bad of [
      { chapters: [{ id: 'one', from: 2 }] },
      { chapters: [{ id: 'one', from: 1 }, { id: 'two', from: 1 }] },
      { chapters: [{ id: 'one', from: 1 }, { id: 'two', from: 15 }] },
      { chapters: [{ id: 'one', from: 1 }, { id: 'one', from: 5 }] },
      { remarks: [{ number: 15, id: 'r' }] },
      { remarks: [{ number: 2, id: 'r' }, { number: 2, id: 's' }] },
    ]) expect(() => loadOriginalBook(synthetic(bad)), JSON.stringify(bad)).toThrow();
  });
});

describe('the number marked next (ft_1_59 rule 1)', () => {
  const held = (number: number, demand: Record<string, number>, learned = false): HeldNumber => ({ number, demand, learned });
  const levels = { treble: 3, values: 2 };

  it('ft_1_59.AC10: is the first in print order not learned, whatever order they are given in', () => {
    expect(nextNumber([held(3, { treble: 3 }), held(1, { treble: 1 }, true), held(2, { treble: 3 })], levels)).toBe(2);
  });

  it('ft_1_59.AC10: passes over one more than one level above, on one ladder or on two', () => {
    expect(nextNumber([held(1, { treble: 5 }), held(2, { treble: 4, values: 3 }), held(3, { treble: 4 })], levels)).toBe(3);
  });

  it('ft_1_59.AC10: is the first not learned when all left are far above, and none when all are learned', () => {
    expect(nextNumber([held(2, { treble: 9 }), held(1, { treble: 1 }, true), held(3, { treble: 8 })], levels)).toBe(2);
    expect(nextNumber([held(1, { treble: 1 }, true)], levels)).toBeNull();
  });
});
