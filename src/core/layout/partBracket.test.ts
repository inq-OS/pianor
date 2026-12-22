// Covers ft_1_36.AC9.
import { describe, expect, it } from 'vitest';
import { partBracket } from './partBracket';

describe('the bracket of a song part over its first bar (ft_1_36 rule 7)', () => {
  it('ft_1_36.AC9 hooks down at the bar line and at the bar\'s end, its line starting after the words', () => {
    const [left, line, right] = partBracket({ x: 100, width: 300 }, { y: 50, end: 180 }, 20);
    expect(left).toMatchObject({ x1: 100, x2: 100 });
    expect(line!.x1).toBeGreaterThan(180);
    expect(line).toMatchObject({ y1: 50, y2: 50, x2: right!.x1 });
    expect(right!.x1).toBeLessThan(400);
    expect(right!.y2).toBeGreaterThan(50);
  });

  it('ft_1_36.AC9 words as wide as the bar keep the left hook alone', () => {
    expect(partBracket({ x: 100, width: 100 }, { y: 50, end: 195 }, 20)).toHaveLength(1);
  });
});
