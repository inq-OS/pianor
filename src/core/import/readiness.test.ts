import { describe, expect, it } from 'vitest';
import { problemBars, readiness } from './readiness';

const p = (bar: number) => ({ bar, beat: 1, hand: 'RH' as const, what: 'a note not taken' });

describe('readiness of a read sheet (ft_Y_19)', () => {
  it('ft_Y_19.AC3 is the share of bars that came in whole: a bar with any problem counts once', () => {
    expect(readiness(8, [])).toBe(1);
    expect(readiness(8, [p(2), p(2), p(5)])).toBe(0.75);
    expect(readiness(4, [p(1), p(2), p(3), p(4)])).toBe(0);
  });

  it('the problem bars in order, each once, those past the end left out; no bars is not ready', () => {
    expect(problemBars(8, [p(5), p(2), p(5), p(9)])).toEqual([2, 5]);
    expect(readiness(0, [])).toBe(0);
  });
});
