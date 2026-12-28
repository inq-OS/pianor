import { describe, expect, it } from 'vitest';
import czerny from '../../../content/books/czerny-op599.json';
import gurlitt from '../../../content/books/gurlitt-op82.json';
import { bookSubtitleKey, bookTitleKey, bookToOpen, chapterKey, chaptersOf, loadOriginalBook, nextNumber, numberSpreads, partToOpen, remarkKey, spreadOf, type HeldNumber } from './originalBook';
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

  it.each([['Czerny Op. 599', czerny], ['Gurlitt Op. 82', gurlitt]])('ft_1_59.AC9: %s has all its hundred numbers, and every word of it has a string', (_, shipped) => {
    const book = loadOriginalBook(shipped);
    expect(numberSpreads(book).flatMap((s) => [...s.left, ...s.right])).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    const keys = [bookTitleKey(book.id), ...(shipped === czerny ? [bookSubtitleKey(book.id)] : []), ...chaptersOf(book).map((c) => chapterKey(book.id, c.id)), ...book.remarks.map((r) => remarkKey(book.id, r.id))];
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

describe('the stack of old books (ft_1_59)', () => {
  const book = (id: string, over: { inHand?: boolean; learned?: number } = {}) => ({ id, inHand: false, learned: 0, ...over });

  it('ft_1_59.AC14: opens the book read last, else the piece in hand\'s, else one learned in, else the top one', () => {
    const books = [book('top'), book('begun', { learned: 2 }), book('held', { inHand: true }), book('last')];
    expect(bookToOpen(books, 'last')).toBe('last');
    expect(bookToOpen(books, 'off-the-stack')).toBe('held');
    expect(bookToOpen(books.filter((b) => b.id !== 'held'))).toBe('begun');
    expect(bookToOpen([book('top'), book('other')])).toBe('top');
  });

  it('ft_1_59.AC14: a number in parts opens its first part not learned, and the one played least once all are', () => {
    const part = (learned: boolean, plays = 0) => ({ learned, plays });
    expect(partToOpen([part(true, 1), part(false), part(false)])).toBe(1);
    expect(partToOpen([part(true, 3), part(true, 1), part(true, 1)])).toBe(1);
    expect(partToOpen([part(true, 1)])).toBe(0);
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
