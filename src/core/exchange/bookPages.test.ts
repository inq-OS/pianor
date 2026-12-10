import { describe, expect, it } from 'vitest';
import { bookSpreads } from './bookPages';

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
