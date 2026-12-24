// Covers ft_1_19.AC15: the view's way up a tall picture and back.
import { describe, expect, it } from 'vitest';
import { glideAt } from './glide';

describe('how far a gliding view has come (ft_1_19.AC15)', () => {
  it('starts and ends at rest, on whole pixels, and never turns back', () => {
    const steps = Array.from({ length: 201 }, (_, i) => glideAt(i * 10, 2000, 1064));
    expect(steps[0]).toBe(0);
    expect(steps[200]).toBe(1064);
    expect(steps.every((s, i) => Number.isInteger(s) && (i === 0 || s >= steps[i - 1]!))).toBe(true);
    // slow at both ends, quick in the middle
    expect(steps[20]!).toBeLessThan(1064 * 0.05);
    expect(steps[100]).toBe(532);
    expect(1064 - steps[180]!).toBeLessThan(1064 * 0.05);
  });

  it('is there at once before its first moment and after its last', () => {
    expect(glideAt(-50, 900, 360)).toBe(0);
    expect(glideAt(5000, 900, 360)).toBe(360);
  });
});
