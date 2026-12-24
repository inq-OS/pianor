import { describe, expect, it } from 'vitest';
import { AGAIN_KEYS, againShape } from './againShapes';
import { partsBounds } from './shapes';

describe('the picture of why a run is asked again (ft_1_32 rule 22)', () => {
  it('ft_1_32.AC32 each picture is its own and stays inside its box; too many slips are a count, no picture', () => {
    const shapes = (['uneven', 'rushed', 'names'] as const).map((kind) => againShape({ kind })!);
    expect(new Set(shapes.map((s) => JSON.stringify(s))).size).toBe(3);
    for (const s of shapes) {
      const box = partsBounds(s.parts);
      expect(Math.min(box.left, box.top)).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(s.width);
      expect(box.bottom).toBeLessThanOrEqual(s.height);
    }
    expect(againShape({ kind: 'slips', slips: 2, allowed: 1 })).toBeNull();
  });

  it('ft_1_32.AC32 uneven keys fall both late and early, rushed ones ever further ahead of the beat', () => {
    const off = (keys: readonly number[]) => keys.map((at, i) => at - i);
    expect(off(AGAIN_KEYS.uneven).some((d) => d > 0) && off(AGAIN_KEYS.uneven).some((d) => d < 0)).toBe(true);
    expect(off(AGAIN_KEYS.rushed).every((d, i, all) => i === 0 || d < all[i - 1]!)).toBe(true);
  });
});
