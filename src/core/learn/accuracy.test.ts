import { describe, expect, it } from 'vitest';
import { accuracyMedal, ACCURACY_RULES, slipLine, slipLines } from './accuracy';

describe('the accuracy lines (ft_1_67 rule 6, the outside review\'s point 7)', () => {
  it('ft_1_67.AC2 a line is the slips a player at its accuracy stays within in 3 runs of 4, never under its floor', () => {
    const table = [25, 109, 200, 545].map((steps) => [steps, ...Object.values(slipLines(steps))]);
    expect(table).toEqual([[25, 0, 1, 3], [109, 1, 2, 3], [200, 2, 3, 5], [545, 4, 7, 13]]);
  });

  it('ft_1_67.AC2 the medal is the tightest line a run meets; past the bronze line none', () => {
    expect([0, 1, 2, 3, 4].map((slips) => accuracyMedal(25, slips))).toEqual(['gold', 'silver', 'bronze', 'bronze', null]);
    expect([1, 2, 3, 4].map((slips) => accuracyMedal(200, slips))).toEqual(['gold', 'gold', 'silver', 'bronze']);
    expect(accuracyMedal(16, 1)).toBe('silver');
  });

  it('ft_1_67 rule 6: a line never falls below its floor and grows with the steps', () => {
    expect(slipLine(1, ACCURACY_RULES.bronze, ACCURACY_RULES.bronzeFloor)).toBe(3);
    expect(slipLine(0, ACCURACY_RULES.gold, 0)).toBe(0);
    let last = 0;
    for (let steps = 1; steps <= 2000; steps += 37) {
      const line = slipLine(steps, ACCURACY_RULES.silver, ACCURACY_RULES.silverFloor);
      expect(line).toBeGreaterThanOrEqual(last);
      last = line;
    }
  });

  it('ft_1_67 rule 6: the binomial quantile holds for long pieces without overflow (2000 steps at 98%: mean 40)', () => {
    const line = slipLine(2000, 0.98, 0);
    expect(line).toBeGreaterThan(40);
    expect(line).toBeLessThan(50);
  });
});
