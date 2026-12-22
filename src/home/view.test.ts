// Covers the parent's page's own small rules (ft_Y_17.AC36, ft_Y_17.AC38).
import { describe, expect, it } from 'vitest';
import { barRange, mayRefresh } from './view';

describe("the parent's page", () => {
  it('ft_Y_17.AC36 writes the bars chosen as a range, and says when the last bar is still to be tapped', () => {
    expect(barRange({ from: 2, to: 3 }, false)).toBe('2-3');
    expect(barRange({ from: 4, to: 4 }, false)).toBe('4');
    expect(barRange({ from: 2, to: 2 }, true)).toBe('2-?');
  });

  it('ft_Y_17.AC38 does not draw itself anew while the parent types, as in the words of a block', () => {
    expect(mayRefresh([null, false, null], 'BODY')).toBe(true);
    expect(mayRefresh([null, false, null])).toBe(true);
    expect(mayRefresh([null, false, null], 'TEXTAREA')).toBe(false);
    expect(mayRefresh([null, false, null], 'INPUT')).toBe(false);
    expect(mayRefresh([null, {}, false], 'BODY')).toBe(false);
  });
});
