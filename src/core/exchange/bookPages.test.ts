import { describe, expect, it } from 'vitest';
import { bookSpreads, wholeBook } from './bookPages';

const entry = (pair: string, piece: string, state: 'heard' | 'mine') => ({ pair, piece, state });

describe('the phrase book\'s pages (ft_1_22.AC13)', () => {
  it('ft_1_22.AC13 puts heard pairs on the left page and mine on the right, by piece, a few to a page', () => {
    const spreads = bookSpreads([
      entry('a@1', 'a', 'mine'), entry('b@1', 'b', 'heard'), entry('a@2', 'a', 'mine'), entry('c@1', 'c', 'mine'), entry('b@2', 'b', 'heard'),
    ], 3);
    expect(spreads).toEqual([
      { heard: [{ piece: 'b', pairs: ['b@1', 'b@2'] }], mine: [{ piece: 'a', pairs: ['a@1', 'a@2'] }] },
      { heard: [], mine: [{ piece: 'c', pairs: ['c@1'] }] },
    ]);
  });

  it('ft_1_22.AC13 a two-hand pair takes two rows, and a pair too tall for a page still gets one', () => {
    const tall = (pair: string, piece: string) => ({ ...entry(pair, piece, 'mine'), rows: 2 });
    expect(bookSpreads([tall('a@1', 'a'), tall('a@2', 'a'), tall('b@1', 'b')], 3).map((s) => s.mine)).toEqual([
      [{ piece: 'a', pairs: ['a@1'] }], [{ piece: 'a', pairs: ['a@2'] }], [{ piece: 'b', pairs: ['b@1'] }],
    ]);
    expect(bookSpreads([tall('a@1', 'a')], 1)[0]!.mine).toEqual([{ piece: 'a', pairs: ['a@1'] }]);
  });

  it('ft_1_22.AC13 an empty book has one empty spread', () => {
    expect(bookSpreads([], 3)).toEqual([{ heard: [], mine: [] }]);
  });
});

describe('the taught tunes in the phrase book (ft_1_22.AC18)', () => {
  const tune = (id: string, state: 'heard' | 'mine') => ({ ...entry(id, id, state), rows: 2, head: 1 });

  it('ft_1_22.AC18 the taught tunes come before the pairs, on spreads of their own, heard and mine apart', () => {
    const spreads = wholeBook([tune('t1', 'heard'), tune('t2', 'mine')], [entry('a@1', 'a', 'mine')], 6);
    expect(spreads).toEqual([
      { heard: [{ piece: 't1', pairs: ['t1'] }], mine: [{ piece: 't2', pairs: ['t2'] }] },
      { heard: [], mine: [{ piece: 'a', pairs: ['a@1'] }] },
    ]);
  });

  it('ft_1_22.AC18 a page holds as many tunes as fit with their faces, the rest on the next', () => {
    const spreads = wholeBook([tune('t1', 'mine'), tune('t2', 'mine'), tune('t3', 'mine')], [], 6);
    expect(spreads.map((s) => s.mine.map((g) => g.piece))).toEqual([['t1', 't2'], ['t3']]);
  });

  it('ft_1_22.AC18 a book of one kind has no empty spread of the other, and an empty book one spread', () => {
    expect(wholeBook([], [entry('a@1', 'a', 'mine')], 6)).toHaveLength(1);
    expect(wholeBook([], [], 6)).toEqual([{ heard: [], mine: [] }]);
  });
});
