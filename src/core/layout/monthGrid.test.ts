import { expect, it } from 'vitest';
import { monthGrid, practiceTint } from './monthGrid';

it('ft_1_26.AC4 keeps a day of the week in its column and the boxes as large in every month', () => {
  const area = { x: 8, y: 30, w: 146, h: 110 };
  const four = monthGrid(area, 4), six = monthGrid(area, 6);
  expect(four).toEqual(six.slice(0, 4));
  expect(six[5]![6]).toEqual({ x: 8 + 6 * 20, y: 30 + 5 * 18, w: 20, h: 18 });
});

it('tints a day by its minutes of practice', () => {
  expect([0, 1, 10, 19.9, 20].map(practiceTint)).toEqual([0, 1, 2, 2, 3]);
});
