import { describe, expect, it } from 'vitest';
import { sharePercent } from './sharePercent';

describe('ft_1_12.AC3 a share as a whole percent', () => {
  it('is 100 only for all of it, and rounds as usual below', () => {
    expect([1, 299 / 300, 0.994, 0.906, 0.904, 0].map(sharePercent)).toEqual([100, 99, 99, 91, 90, 0]);
  });
});
