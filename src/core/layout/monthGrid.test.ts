import { expect, it } from 'vitest';
import { monthGrid, practiceTint, shareLines } from './monthGrid';

it('ft_1_26.AC4 keeps a day of the week in its column and the boxes as large in every month', () => {
  const area = { x: 8, y: 30, w: 146, h: 110 };
  const four = monthGrid(area, 4), six = monthGrid(area, 6);
  expect(four).toEqual(six.slice(0, 4));
  expect(six[5]![6]).toEqual({ x: 8 + 6 * 20, y: 30 + 5 * 18, w: 20, h: 18 });
});

it('tints a day by its minutes of practice', () => {
  expect([0, 1, 10, 19.9, 20].map(practiceTint)).toEqual([0, 1, 2, 2, 3]);
});

it('gives every entry of a day its lines while they fit, then shortens the longest, then leaves the last ones out with a line to say so', () => {
  expect(shareLines([5, 1], 8)).toEqual([5, 1]);
  expect(shareLines([5, 4, 1], 8)).toEqual([4, 3, 1]);
  expect(shareLines([1, 1, 1], 3)).toEqual([1, 1, 1]);
  expect(shareLines([2, 1, 3, 1], 3)).toEqual([1, 1, 0, 0]);
  expect(shareLines([1], 0)).toEqual([0]);
  expect(shareLines([], 4)).toEqual([]);
});
