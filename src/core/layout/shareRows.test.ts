import { describe, expect, it } from 'vitest';
import { shareRows } from './shareRows';

describe('shareRows', () => {
  it('shares the whole run out between the rows, so less than a row per row is left under the last', () => {
    for (const [height, count] of [[135, 5], [135, 4], [91, 4], [164, 4]] as const) {
      const rows = shareRows(32, height, count);
      const end = rows.at(count - 1) + rows.step;
      expect(end).toBeLessThanOrEqual(32 + height);
      expect(32 + height - end).toBeLessThan(count);
    }
  });

  it('starts the first row at the top and steps evenly', () => {
    const rows = shareRows(10, 100, 4);
    expect([0, 1, 2, 3].map(rows.at)).toEqual([10, 35, 60, 85]);
  });

  it('keeps a step of at least one row', () => {
    expect(shareRows(0, 2, 5).step).toBe(1);
    expect(shareRows(0, 10, 0).step).toBe(10);
  });
});
