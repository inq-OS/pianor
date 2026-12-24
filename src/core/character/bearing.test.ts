import { describe, expect, it } from 'vitest';
import { bearingOf, PLAIN_BEARING } from './bearing';

describe('a character\'s nature in how it moves (ft_1_24.AC13)', () => {
  const middle = { pace: 0.5, talk: 0.5, wander: 0.5 };

  it('ft_1_24.AC13 one of the middle, or with no music of its own, moves as is usual', () => {
    expect(bearingOf(undefined)).toEqual(PLAIN_BEARING);
    for (const share of Object.values(bearingOf(middle))) expect(share).toBeCloseTo(1);
  });

  it('ft_1_24.AC13 a quick one steps faster, rests shorter and turns sooner', () => {
    const slow = bearingOf({ ...middle, pace: 0.2 }), quick = bearingOf({ ...middle, pace: 0.8 });
    expect(quick.step).toBeGreaterThan(slow.step);
    expect(quick.rest).toBeLessThan(slow.rest);
    expect(quick.react).toBeLessThan(slow.react);
  });

  it('ft_1_24.AC13 one of few words listens longer, one of many looks up from farther; one who makes up its own keeps less to its place', () => {
    const few = bearingOf({ ...middle, talk: 0.1 }), many = bearingOf({ ...middle, talk: 0.9 });
    expect(few.listen).toBeGreaterThan(many.listen);
    expect(few.near).toBeLessThan(many.near);
    expect(bearingOf({ ...middle, wander: 0.9 }).home).toBeLessThan(bearingOf({ ...middle, wander: 0.1 }).home);
  });

  it('ft_1_24.AC13 at a dial\'s end nothing stops or runs away', () => {
    for (const end of [0, 1]) for (const share of Object.values(bearingOf({ pace: end, talk: end, wander: end }))) {
      expect(share).toBeGreaterThan(0.25);
      expect(share).toBeLessThan(1.75);
    }
  });
});
