import { describe, expect, it } from 'vitest';
import keri from '../../../../../content/world/keri.json';
import { loadWorld } from '../../../../core/world/world.ts';
import { seen, type V3 } from '../paint/stage.ts';
import { F, SHARED } from './pierInks.ts';
import { paintPier, PIER_H, PIER_W } from './pierPicture.ts';
import { deckAt, END, FREE, HORIZON, LOW, onPier, pierView, STATUE, treadAt, underPier } from './pierShape.ts';

const picture = paintPier(loadWorld(keri));
const at = (x: number, y: number): number => picture.pixels[y * PIER_W + x]!;
const sea = new Set<number>(F.sea);
/** The share of the pixels in a box that belong to a run. */
const share = (run: readonly number[], [x0, y0, x1, y1]: readonly [number, number, number, number]): number => {
  const places = new Set(run);
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (places.has(at(x, y))) n++;
  return n / ((x1 - x0) * (y1 - y0));
};

describe('the pier from the sea', () => {
  it('fills a whole screen with colours its palette holds', () => {
    expect([picture.width, picture.height]).toEqual([PIER_W, PIER_H]);
    const last = SHARED.at('day').length;
    expect(last).toBeLessThanOrEqual(256);
    expect(picture.pixels.every((c) => c > 0 && c < last)).toBe(true);
  });

  it('has the open sea at the left and the meadow at the right, under a level horizon', () => {
    expect(share(F.sea, [0, HORIZON + 2, 60, 290])).toBeGreaterThan(0.95);
    expect(share(F.sea, [0, 0, 200, HORIZON - 2])).toBe(0);
    expect(share(F.far, [560, 125, 600, 160])).toBeGreaterThan(0.6);
  });

  it('shows no sea through the stone of deck, stairs and platform', () => {
    const wet = ([x0, y0, x1, y1]: readonly number[]): string[] => { const spots: string[] = []; for (let y = y0!; y < y1!; y++) for (let x = x0!; x < x1!; x++) if (sea.has(at(x, y))) spots.push(`${x},${y}`); return spots; };
    for (const box of [[190, 214, 226, 260], [190, 260, 238, 316], [215, 322, 380, 345]]) expect(wet(box)).toEqual([]);
  });

  it('merges the pier into her boulder: no ink line down the cliff where it meets the deck', () => {
    const inky = [...Array(40).keys()].filter((k) => [223, 224, 225, 226].some((x) => at(x, 218 + k) === F.crag[0]));
    expect(inky.length).toBeLessThan(8);
  });

  it('has the village small on the far hill: the lighthouse whole under the sky, blue and red roofs beside it, the sea behind', () => {
    expect(share(F.tile, [506, 12, 519, 40])).toBeGreaterThan(0.3);
    expect(share(F.sky, [490, 0, 530, 7])).toBeGreaterThan(0.9);
    expect(share(F.crag, [496, 44, 524, 66])).toBeGreaterThan(0.9);
    expect(share(F.tin, [505, 71, 535, 78])).toBeGreaterThan(0.5);
    expect(share(F.tile, [450, 72, 484, 84])).toBeGreaterThan(0.2);
    expect(share(F.sea, [580, HORIZON + 2, 600, 86])).toBeGreaterThan(0.7);
  });

  it('shows water through an arch, darker than the open sea beside it', () => {
    const tone = ([x0, y0, x1, y1]: readonly number[]): number => { let sum = 0, n = 0; for (let y = y0!; y < y1!; y++) for (let x = x0!; x < x1!; x++) { const k = F.sea.indexOf(at(x, y)); if (k >= 0) { sum += k; n++; } } expect(n).toBeGreaterThan(20); return sum / n; };
    expect(tone([392, 192, 412, 201])).toBeLessThan(tone([440, 206, 480, 220]));
  });
});

describe('the pier in metres', () => {
  it('comes down from its end by even steps to a platform just over the water', () => {
    const levels = [END, ...[0, 1, 2, 3, 4, 5].map(treadAt), LOW], falls = levels.slice(1).map((y, i) => levels[i]! - y);
    for (const fall of falls) expect(fall).toBeCloseTo(falls[0]!, 5);
    expect(falls[0]).toBeLessThan(0.35);
    expect(LOW).toBeLessThan(0.6);
    expect(deckAt(FREE)).toBeCloseTo(END, 5);
  });

  it('stands with her in the middle of the picture, and a grown-up on the platform reaches a tenth of the picture', () => {
    const foot = (y: number): V3 => [STATUE[0], y, STATUE[1]], [x] = seen(pierView(), foot(LOW));
    expect(Math.abs(x - PIER_W / 2)).toBeLessThan(24);
    const tall = seen(pierView(), foot(LOW))[1] - seen(pierView(), foot(LOW + 1.75))[1];
    expect(tall).toBeGreaterThan(24);
    expect(tall).toBeLessThan(40);
  });

  it('knows the water that lies under it', () => {
    const [x, z] = onPier(20, 0);
    expect(underPier(x, z)).toBe(true);
    expect(underPier(...onPier(20, 6))).toBe(false);
  });
});
