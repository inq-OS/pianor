import { describe, expect, it } from 'vitest';
import { bookToOpen, chaptersOf, loadOriginalBook, movesOf, nextNumber, numberSpreads, partToOpen, spreadOf, type HeldNumber } from './originalBook';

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

  it('ft_1_59.AC18: a book whose print names no chapters goes by tens, two pages at a time', () => {
    const book = loadOriginalBook({ schemaVersion: 1, id: 'b', composer: 'C', opus: 'Op. 1', numbers: 23, remarks: [] });
    expect(chaptersOf(book)).toEqual([{ id: null, from: 1, to: 10 }, { id: null, from: 11, to: 20 }, { id: null, from: 21, to: 23 }]);
    expect(numberSpreads(book)).toHaveLength(3);
  });

  it('ft_1_59.AC19: a remark that asks for a number a semitone away does so for every number it runs to', () => {
    const book = loadOriginalBook(synthetic({ remarks: [{ number: 1, id: 'all', moves: [1, -1], sameFingers: true, to: 3 }, { number: 5, id: 'low', moves: [-1] }, { number: 6, id: 'hold' }] }));
    expect([1, 3].map((n) => movesOf(book, n))).toEqual([{ by: [1, -1], fingers: true }, { by: [1, -1], fingers: true }]);
    expect(movesOf(book, 5)).toEqual({ by: [-1], fingers: false });
    expect([4, 6, 7].map((n) => movesOf(book, n))).toEqual([null, null, null]);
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
