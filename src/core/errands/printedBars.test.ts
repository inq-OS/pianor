import { describe, expect, it } from 'vitest';
import { printedSpan } from './printedBars';

describe('the bars of an ask as the staff prints them', () => {
  it('ft_1_55.AC7 a pick-up bar is 0, so the bars after it are one less than their place in the piece', () => {
    expect(printedSpan({ from: 1, to: 3 }, 0)).toEqual({ from: 0, to: 2 });
    expect(printedSpan({ from: 1, to: 3 }, 1)).toEqual({ from: 1, to: 3 });
    expect(printedSpan({ from: 5, to: 8 })).toEqual({ from: 5, to: 8 });
  });
});
