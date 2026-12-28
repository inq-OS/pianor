import { describe, expect, it } from 'vitest';
import { EXAMPLE_SPEED, exampleSpeedMark, nextExampleSpeed } from './exampleSpeed';

describe('how fast examples sound (ft_1_20.AC34)', () => {
  it('ft_1_20.AC34 steps from half to three times the tempo and stops at both ends', () => {
    const up = [EXAMPLE_SPEED.min];
    while (nextExampleSpeed(up.at(-1)!, 1) !== up.at(-1)) up.push(nextExampleSpeed(up.at(-1)!, 1));
    expect(up).toEqual([50, 75, 100, 125, 150, 175, 200, 225, 250, 275, 300]);
    const down = [...up].reverse();
    expect(down.slice(0, -1).map((v) => nextExampleSpeed(v, -1))).toEqual(down.slice(1));
    expect(nextExampleSpeed(50, -1)).toBe(50);
  });

  it('ft_1_20.AC34 comes back to the steps from a value between them', () => {
    expect(nextExampleSpeed(110, 1)).toBe(125);
    expect(nextExampleSpeed(110, -1)).toBe(100);
  });

  it('ft_1_20.AC34 is written as a share of the tempo, with a comma in Estonian', () => {
    expect([50, 100, 125, 300].map((v) => exampleSpeedMark(v, 'en'))).toEqual(['×0.5', '×1', '×1.25', '×3']);
    expect(exampleSpeedMark(150, 'et')).toBe('×1,5');
  });
});
