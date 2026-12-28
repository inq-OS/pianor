import { describe, expect, it } from 'vitest';
import { burstsAt, BURSTS, RAIN_SHEETS, RAIN_TILE, rainLean, rainSlide, rainTile, wetPalette, windowCut } from './rain';

const light = (rgb: number) => 0.3 * (rgb >> 16) + 0.59 * ((rgb >> 8) & 0xff) + 0.11 * (rgb & 0xff);
const spread = (rgb: number) => { const c = [rgb >> 16, (rgb >> 8) & 0xff, rgb & 0xff]; return Math.max(...c) - Math.min(...c); };
const wetPixels = (tile: { rgba: Uint8Array }) => tile.rgba.filter((v, i) => i % 4 === 3 && v > 0).length;

describe('rain over a painted place (ft_1_14)', () => {
  it('ft_1_14.AC10 more falls and it leans further the harder it blows, the wind\'s own way, and most of the picture stays clear', () => {
    for (const sheet of Object.values(RAIN_SHEETS)) {
      const wet = ([0, 1, 2, 3] as const).map((wind) => wetPixels(rainTile(sheet, wind, 1, 'day')));
      for (let i = 1; i < wet.length; i++) expect(wet[i]!).toBeGreaterThan(wet[i - 1]!);
      expect(wet[3]! / RAIN_TILE ** 2).toBeLessThan(0.08);
    }
    expect(([0, 1, 2, 3] as const).map((wind) => rainLean(wind, 1))).toEqual([...([0, 1, 2, 3] as const).map((wind) => rainLean(wind, 1))].sort((a, b) => a - b));
    expect(rainLean(3, -1)).toBe(-rainLean(3, 1));
  });

  it('ft_1_14.AC10 a sheet slides along its own streaks', () => {
    for (const way of [1, -1] as const) {
      const { x, y } = rainSlide(RAIN_SHEETS.near, 3, way, 1000);
      expect(y).toBeGreaterThan(400);
      expect(Math.abs(x - rainLean(3, way) * y)).toBeLessThan(1);
    }
  });

  it('ft_1_14.AC10 the drops land on the ground given, each time somewhere else', () => {
    const ground = { x: 10, y: 100, w: 300, h: 60 }, first = burstsAt(0, ground, 2, 'day'), later = burstsAt(400, ground, 2, 'day');
    expect(first).toHaveLength(BURSTS[2]!);
    for (const { x, y } of [...first, ...later]) {
      expect(x >= 10 && x < 310).toBe(true);
      expect(y >= 99 && y < 160).toBe(true);
    }
    expect(first.filter((d, k) => d.x === later[k]!.x && d.y === later[k]!.y).length).toBeLessThan(3);
  });

  it('ft_1_14.AC10 a wet sky dulls and darkens a picture\'s colours, blue most, an evening\'s red too, and lets a lamp glow', () => {
    const [sky, grass, evening] = wetPalette([0x3a7fd0, 0x4a8a3a, 0xe0704a]) as [number, number, number];
    expect(wetPalette([0xffc04a], true)).toEqual([0xffc04a]);
    expect(spread(evening)).toBeLessThan(0.5 * spread(0xe0704a));
    expect(spread(sky)).toBeLessThan(0.6 * spread(0x3a7fd0));
    expect(spread(grass)).toBeLessThan(spread(0x4a8a3a));
    for (const [wet, dry] of [[sky, 0x3a7fd0], [grass, 0x4a8a3a]] as const) expect(light(wet)).toBeLessThan(light(dry));
  });

  it('ft_1_14.AC10 a room\'s windows are cut out of all its looks, and the open air alone lies behind them in its place', () => {
    // a wall of 4 x 3 with a window of two panes, a post between them; the air is 9 away
    const depth = { pixels: Uint8Array.from([2, 2, 2, 2, 9, 2, 9, 2, 2, 2, 2, 2]) };
    const look = (wall: number) => ({ width: 4, height: 3, pixels: Uint8Array.from(depth.pixels, (d) => (d === 9 ? 7 : wall)) });
    const { room, air } = windowCut([look(3), look(4)], depth, 9);
    expect(room.map(({ pixels }) => [...pixels])).toEqual([3, 4].map((w) => [w, w, w, w, 0, w, 0, w, w, w, w, w]));
    expect({ x: air?.x, y: air?.y, w: air?.bitmap.width, pixels: [...air!.bitmap.pixels] }).toEqual({ x: 0, y: 1, w: 3, pixels: [7, 0, 7] });
    expect(windowCut([look(3)], { pixels: new Uint8Array(12) }, 9).air).toBeNull();
  });
});
