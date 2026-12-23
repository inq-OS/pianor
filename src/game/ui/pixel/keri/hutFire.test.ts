import { describe, expect, it } from 'vitest';
import { hutFireAt, litPlaces, type HutStill, type LitPlace } from './hutFire';
import { PAN } from './hutFairy';
import { SHARED } from './hutScene';

const W = 640, H = 360, SKY = SHARED.run.sky[2]!, STONE = SHARED.fine.crag[8]!;
/** A bare stand-in for the picture: sky all over, with a wall of stone left of the pan that faces the fire. */
function still(): HutStill {
  const pixels = new Uint8Array(W * H).fill(SKY), found = new Map<number, LitPlace>();
  for (let y = PAN.y - 60; y < PAN.y; y++) for (let x = PAN.x - 60; x < PAN.x - 40; x++) {
    pixels[y * W + x] = STONE;
    found.set(y * W + x, { from: [x - PAN.x, y - PAN.y, 0], faces: [1, 0, 0], dim: 0, own: 0.5 });
  }
  return { width: W, height: H, pixels, places: litPlaces(found), water: { at: new Uint32Array(0), own: new Uint8Array(0) } };
}
const ember = new Set([...SHARED.run.ember, ...SHARED.fine.ember]);
const warm = (pixels: Uint8Array, from: number, to: number): number => pixels.filter((c, i) => i % W >= from && i % W < to && ember.has(c)).length;

describe('the docks hut\'s fire', () => {
  const back = still();

  it('burns and lights the stone near it at dusk and night', () => {
    for (const phase of ['dusk', 'night'] as const) {
      const { pixels, glow } = hutFireAt(back, phase, 4000);
      expect(warm(pixels, PAN.x - 30, PAN.x + 30)).toBeGreaterThan(80);
      expect(warm(pixels, PAN.x - 60, PAN.x - 40)).toBeGreaterThan(200);
      expect(glow.some((g) => g > 0.3)).toBe(true);
    }
  });

  it('is cold by day: no flame, no light, no glow, and it does not change', () => {
    const { pixels, glow } = hutFireAt(back, 'day', 4000);
    expect(warm(pixels, 0, W)).toBe(0);
    expect(glow.every((g) => g === 0)).toBe(true);
    expect(hutFireAt(back, 'day', 9000).pixels).toEqual(pixels);
  });

  it('moves its light with the flame, and one moment always looks the same', () => {
    const at = (t: number): Uint8Array => hutFireAt(back, 'night', t).pixels, first = at(1000);
    expect(at(1000)).toEqual(first);
    const moved = at(2600).filter((c, i) => i % W < PAN.x - 40 && c !== first[i]).length;
    expect(moved).toBeGreaterThan(10);
  });

  it('glows on bare sky only and leaves the picture it lies over as it was', () => {
    const before = back.pixels.slice(), { pixels, glow } = hutFireAt(back, 'night', 4000), sky = new Set([...SHARED.fine.sky, ...SHARED.fine.cloud]);
    expect([...glow].every((g, i) => g === 0 || sky.has(pixels[i]!))).toBe(true);
    expect(back.pixels).toEqual(before);
  });

  it('keeps cracks and faces turned from the fire out of the places it can light', () => {
    const place = (own: number, faces: LitPlace['faces']): LitPlace => ({ from: [-30, -10, 0], faces, dim: 0, own });
    expect(litPlaces(new Map([[1, place(0.5, [1, 0, 0])], [2, place(0.1, [1, 0, 0])], [3, place(0.5, [-1, 0, 0])]])).at).toEqual(Uint32Array.of(1));
  });
});
