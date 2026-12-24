import { describe, expect, it } from 'vitest';
import { readTaps, TAP_TEST_RULES, tapClicks } from './tapTest';

const clicks = tapClicks(1000);
/** Taps `late` ms after each click, moved by `wobble` in turn. */
const taps = (late: number, wobble: readonly number[] = [0]) => clicks.map((c, i) => c + late + wobble[i % wobble.length]!);

describe('the tap test', () => {
  it('ft_1_89.AC8 finds how late the keys are from taps along with the clicks, early ones too', () => {
    expect(clicks).toHaveLength(TAP_TEST_RULES.clicks);
    expect(readTaps(clicks, taps(84))).toBe(84);
    expect(readTaps(clicks, taps(84, [-20, 0, 20]))).toBe(84);
    expect(readTaps(clicks, taps(-30))).toBe(-30);
  });

  it('ft_1_89.AC8 a few wild or missing taps, and a player who finds the beat late, change nothing', () => {
    expect(readTaps(clicks, taps(90).map((t, i) => (i === 7 ? t + 200 : t)).filter((_, i) => i !== 9))).toBe(90);
    expect(readTaps(clicks, taps(90).map((t, i) => (i < TAP_TEST_RULES.leadClicks ? t + 300 : t)))).toBe(90);
  });

  it('ft_1_89.AC8 refuses uneven taps and too few of them', () => {
    expect(readTaps(clicks, taps(100, [-120, 90, 0, 130, -60]))).toBeNull();
    expect(readTaps(clicks, taps(84).slice(0, 10))).toBeNull();
    expect(readTaps(clicks, [])).toBeNull();
  });
});
