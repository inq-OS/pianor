// Covers ft_1_61.AC9 (a bubble fills while its key is held and is full once held for the note's length).
import { describe, expect, it } from 'vitest';
import { bubbleFill, holdFill, holdVerdict, HOLD_RULES } from './hold';

const rules = { beatMs: 1000, fullAt: 0.85 };

describe('holding a key for its note\'s length (ft_1_61)', () => {
  it('ft_1_61.AC9 the bubble fills with the time held, a two-beat note twice as slowly as a one-beat note', () => {
    expect(holdFill({ pressMs: 0, releaseMs: null, beats: 1 }, 500, rules)).toBeCloseTo(0.5);
    expect(holdFill({ pressMs: 0, releaseMs: null, beats: 2 }, 500, rules)).toBeCloseTo(0.25);
    expect(holdFill({ pressMs: 0, releaseMs: null, beats: 1 }, 3000, rules)).toBe(1);
  });

  it('ft_1_61.AC9 a key let go stops the filling where it was', () => {
    expect(holdFill({ pressMs: 0, releaseMs: 300, beats: 1 }, 5000, rules)).toBeCloseTo(0.3);
  });

  it('ft_1_61.AC9 full from 85% of the length, short when let go before, unknown while still held and not full', () => {
    expect(holdVerdict({ pressMs: 0, releaseMs: 900, beats: 1 }, 900, rules)).toBe('full');
    expect(holdVerdict({ pressMs: 0, releaseMs: 400, beats: 1 }, 400, rules)).toBe('short');
    expect(holdVerdict({ pressMs: 0, releaseMs: null, beats: 1 }, 400, rules)).toBeNull();
    expect(holdVerdict({ pressMs: 0, releaseMs: null, beats: 1 }, 900, rules)).toBe('full');
  });

  it('ft_1_61.AC9 a bubble looks full exactly when its hold counts as full', () => {
    expect(bubbleFill({ pressMs: 0, releaseMs: 850, beats: 1 }, 900, rules)).toBe(1);
    expect(bubbleFill({ pressMs: 0, releaseMs: 840, beats: 1 }, 900, rules)).toBeLessThan(1);
    expect(holdVerdict({ pressMs: 0, releaseMs: 840, beats: 1 }, 900, rules)).toBe('short');
  });

  it('the rules are read at call time, so a tuned value takes effect at once', () => {
    const before = HOLD_RULES.beatMs;
    try {
      HOLD_RULES.beatMs = 500;
      expect(holdFill({ pressMs: 0, releaseMs: null, beats: 1 }, 250)).toBeCloseTo(0.5);
    } finally {
      HOLD_RULES.beatMs = before;
    }
  });
});
