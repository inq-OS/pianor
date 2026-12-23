import { describe, expect, it } from 'vitest';
import { weekBars } from './weekBars';

describe('weekBars', () => {
  it('gives a short piece a numbered square a bar, over the whole room at most', () => {
    expect(weekBars(4, 112)).toEqual({ numbered: true, step: 24, width: 22, strip: 48 });
    expect(weekBars(9, 112)).toMatchObject({ numbered: true, strip: 108 });
  });

  it('gives a longer piece a strip of narrow bars that leaves room for the numbers of the worst beside it', () => {
    for (const count of [10, 16, 33, 64, 120]) {
      const at = weekBars(count, 112);
      expect(at.numbered).toBe(false);
      expect(at.strip).toBeLessThanOrEqual(79);
      expect(at.width).toBeGreaterThanOrEqual(1);
      expect(at.width).toBeLessThanOrEqual(at.step);
    }
    expect(weekBars(16, 112)).toMatchObject({ step: 9, width: 8 });
  });

  it('draws no strip for a piece of more bars than it has pixels, and none for no bars', () => {
    expect(weekBars(400, 112).strip).toBe(0);
    expect(weekBars(0, 112).strip).toBe(0);
  });
});
