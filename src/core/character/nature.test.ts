import { describe, expect, it } from 'vitest';
import { dialAt, dialsOf, dialStepped, turned } from './nature';

const own = { pace: 0.45, talk: 0.6, firm: 0.6, high: 0.5, wander: 0.2 };

describe("a character's dials (ft_1_82 rule 3)", () => {
  it('ft_1_82.AC13 keeps only what differs from its own, and a dial turned back leaves nothing', () => {
    const quick = turned(undefined, 'pace', 0.9, own);
    expect(quick).toEqual({ pace: 0.9 });
    expect(dialsOf(own, quick)).toEqual({ ...own, pace: 0.9 });
    expect(turned(quick, 'pace', 0.45, own)).toBeUndefined();
    // the same dials in whatever order they were turned are written the same
    expect(JSON.stringify(turned(turned(undefined, 'wander', 1, own), 'pace', 0, own))).toBe('{"pace":0,"wander":1}');
  });

  it('ft_1_82.AC13 a step and a press on the track stay between 0 and 1, on whole hundredths', () => {
    expect(dialStepped(0.2, 1)).toBe(0.3);
    expect(dialStepped(0.95, 1)).toBe(1);
    expect(dialStepped(0.05, -1)).toBe(0);
    expect([-1, 0, 0.52, 0.53, 2].map(dialAt)).toEqual([0, 0, 0.5, 0.55, 1]);
  });
});
