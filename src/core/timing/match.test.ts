import { describe, expect, it } from 'vitest';
import { checkStart, clampMatch, nudgeForKey } from './match';

describe('nudging a match by ear', () => {
  it('ft_Y_27.AC3 middle C says in sync; lower keys move earlier, higher later; far keys move further', () => {
    expect(nudgeForKey(60)).toEqual({ kind: 'sync' });
    expect(nudgeForKey(59)).toEqual({ kind: 'move', ms: -2 });
    expect(nudgeForKey(72)).toEqual({ kind: 'move', ms: 2 });
    expect(nudgeForKey(73)).toEqual({ kind: 'move', ms: 10 });
    expect(nudgeForKey(36)).toEqual({ kind: 'move', ms: -10 });
  });

  it('ft_Y_27.AC3 the check starts 30 to 80 ms away from the first alignment, inside the slider', () => {
    const values = [0, 0.99, 0.5, 0.2];
    let i = 0;
    const random = () => values[i++ % values.length]!;
    expect(checkStart(100, random)).toBe(130);
    expect(checkStart(100, random)).toBe(100 - 55);
    expect(clampMatch(1000)).toBe(400);
    expect(clampMatch(-1000.4)).toBe(-400);
  });
});
