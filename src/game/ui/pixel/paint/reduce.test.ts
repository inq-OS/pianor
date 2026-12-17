import { describe, expect, it } from 'vitest';
import { Reducer } from './reduce';

describe('bringing a picture down to the palette (the room, ft_1_18.AC3)', () => {
  const palette = [0x000000, 0x202020, 0x404040, 0x606060, 0x808080, 0xa0a0a0, 0xc0c0c0, 0xffffff, 0x804020, 0x2040a0];
  const allowed = palette.map((_, i) => i);
  /** Every colour of a ramp in one order, then the same colours asked of a fresh reducer in the other order. */
  const both = (exact: boolean): [number[], number[]] => {
    const colours = Array.from({ length: 256 }, (_, k) => [k, (k * 7) % 256, 255 - k] as const);
    const ahead = new Reducer(palette, allowed, exact), back = new Reducer(palette, allowed, exact);
    const a = colours.map(([r, g, b]) => ahead.nearest(r, g, b));
    const z = [...colours].reverse().map(([r, g, b]) => back.nearest(r, g, b)).reverse();
    return [a, z];
  };

  it('ft_1_18.AC3 an exact reducer answers a colour the same whatever was asked before it', () => {
    const [a, z] = both(true);
    expect(z).toEqual(a);
  });

  it('ft_1_18.AC3 the quick reducer, which shares an answer per bucket of colours, does not (why the room is exact)', () => {
    const [a, z] = both(false);
    expect(z).not.toEqual(a);
  });
});
