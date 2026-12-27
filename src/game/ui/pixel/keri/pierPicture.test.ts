import { describe, expect, it } from 'vitest';
import { seen, type V3 } from '../paint/stage.ts';
import { F, SHARED } from './pierInks.ts';
import { paintPier, PIER_H, PIER_W } from './pierPicture.ts';
import { ARCHES, deckAt, DIVE, END, FREE, HORIZON, LOW, onPier, pierView, rimAt, STATUE, treadAt, underPier } from './pierShape.ts';

const picture = paintPier();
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

  it('has the open sea on both sides of her, under a level horizon, and no land', () => {
    expect(share(F.sea, [0, HORIZON + 2, 90, 290])).toBeGreaterThan(0.95);
    expect(share(F.sea, [360, HORIZON + 2, PIER_W, 190])).toBeGreaterThan(0.95);
    expect(share(F.sea, [0, 0, 260, HORIZON - 2])).toBe(0);
    expect(share([...F.far, ...F.tile], [360, 0, PIER_W, 300])).toBeLessThan(0.01);
  });

  it('keeps the sky over the pan free for the fire', () => {
    expect(share([...F.crag, ...F.iron, ...F.cloud], [262, 0, 360, 74])).toBe(0);
  });

  it('shows no sea through the stone of deck, stairs and platform', () => {
    const wet = ([x0, y0, x1, y1]: readonly number[]): string[] => { const spots: string[] = []; for (let y = y0!; y < y1!; y++) for (let x = x0!; x < x1!; x++) if (sea.has(at(x, y))) spots.push(`${x},${y}`); return spots; };
    for (const box of [[215, 232, 240, 262], [220, 276, 250, 300], [282, 326, 375, 340]]) expect(wet(box)).toEqual([]);
  });

  it('leads a stair of its own beside the platform down into the water, pale under it', () => {
    const spot = (k: number): readonly [number, number] => { const s = (k + 0.5) * DIVE.tread, [x, y] = seen(pierView(), [DIVE.from[0] + s * DIVE.way[0], DIVE.top - DIVE.fall * (k + 1), DIVE.from[1] + s * DIVE.way[1]]); return [Math.round(x), Math.round(y)]; };
    // two treads over the water are stone; of those under it the upper one is pale
    for (const k of [1, 3]) { const [x, y] = spot(k); expect(share(F.crag, [x - 4, y, x + 4, y + 1])).toBe(1); }
    for (const k of [6, 8]) { const [x, y] = spot(k); expect(share(F.sea, [x - 4, y - 1, x + 4, y + 1])).toBe(1); }
    const [x, y] = spot(6);
    expect(share(F.sea.slice(6), [x - 4, y - 1, x + 4, y + 1])).toBeGreaterThan(0.5);
  });

  it('has a round platform that holds the foot of the whole stairs', () => {
    const rim = [...Array(72).keys()].map((k) => (k / 36) * Math.PI).map((a) => [Math.cos(a) * rimAt(a), Math.sin(a) * rimAt(a)] as const), mid = [0, 1].map((k) => (Math.max(...rim.map((p) => p[k as 0 | 1])) + Math.min(...rim.map((p) => p[k as 0 | 1]))) / 2), wide = rim.map((p) => Math.hypot(p[0] - mid[0]!, p[1] - mid[1]!));
    expect(Math.max(...wide) - Math.min(...wide)).toBeLessThan(0.2);
    expect(Math.min(...wide)).toBeGreaterThan(6.9);
  });

  it('merges the pier into her boulder: no ink line down the cliff where it meets the deck', () => {
    const inky = [...Array(32).keys()].filter((k) => [245, 246, 247, 248].some((x) => at(x, 242 + k) === F.crag[0]));
    expect(inky.length).toBeLessThan(8);
  });

  it('shows water through an arch, darker than the open sea beside it', () => {
    const tone = ([x0, y0, x1, y1]: readonly number[]): number => { let sum = 0, n = 0; for (let y = y0!; y < y1!; y++) for (let x = x0!; x < x1!; x++) { const k = F.sea.indexOf(at(x, y)); if (k >= 0) { sum += k; n++; } } expect(n).toBeGreaterThan(20); return sum / n; };
    const middle = seen(pierView(), [onPier(ARCHES[2]![0], 0)[0], 0.4, onPier(ARCHES[2]![0], 0)[1]]), [x, y] = [Math.round(middle[0]), Math.round(middle[1])];
    expect(tone([x - 8, y - 6, x + 8, y + 2])).toBeLessThan(tone([x - 40, y + 30, x + 40, y + 45]));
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

  it('stands with her in the middle of the picture, and a grown-up on the platform reaches a fifteenth of the picture', () => {
    const foot = (y: number): V3 => [STATUE[0], y, STATUE[1]], [x] = seen(pierView(), foot(LOW));
    expect(Math.abs(x - PIER_W / 2)).toBeLessThan(24);
    const tall = seen(pierView(), foot(LOW))[1] - seen(pierView(), foot(LOW + 1.75))[1];
    expect(tall).toBeGreaterThan(19);
    expect(tall).toBeLessThan(30);
  });

  it('knows the water that lies under it', () => {
    const [x, z] = onPier(20, 0);
    expect(underPier(x, z)).toBe(true);
    expect(underPier(...onPier(20, 6))).toBe(false);
  });
});
