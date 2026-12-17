// Covers ft_1_62.AC7.
import { describe, expect, it } from 'vitest';
import { paintTotem, TOTEM, TOTEM_PALETTE, totemPalette } from './totem';

describe('the player\'s totem on the room\'s one map (ft_1_62)', () => {
  const totem = paintTotem();
  const at = (x: number, y: number) => totem.pixels[y * totem.width + x]!;

  it('is a carved post with a brass clef on its top and a rope at its foot, standing on the bottom row', () => {
    expect([totem.width, totem.height]).toEqual([TOTEM.w, TOTEM.h]);
    const brass = (p: number) => p >= 13 && p <= 15, rope = (p: number) => p >= 6 && p <= 8, sea = (p: number) => p >= 9 && p <= 12;
    const rows = (test: (p: number) => boolean) => [...Array(TOTEM.h).keys()].filter((y) => [...Array(TOTEM.w).keys()].some((x) => test(at(x, y))));
    expect(Math.max(...rows(brass))).toBeLessThan(TOTEM.h / 2);
    expect(Math.min(...rows(rope))).toBeGreaterThan(TOTEM.h / 2);
    expect(rows(sea).length).toBeGreaterThan(4);
    expect([...Array(TOTEM.w).keys()].some((x) => at(x, TOTEM.h - 1) !== 0)).toBe(true);
  });

  it('is outlined dark all round, the room showing past it', () => {
    for (let x = 0; x < TOTEM.w; x++) {
      const top = [...Array(TOTEM.h).keys()].find((y) => at(x, y) !== 0);
      if (top !== undefined) expect(at(x, top)).toBe(1);
    }
  });

  it('takes the room\'s light at night, as the map\'s paper does', () => {
    const night = totemPalette('night');
    expect(night).toHaveLength(TOTEM_PALETTE.length);
    expect(night[14]! & 255).toBeLessThan(TOTEM_PALETTE[14]! & 255);
    expect(totemPalette('day')).toEqual(TOTEM_PALETTE);
  });
});
