import { describe, expect, it } from 'vitest';
import { glowAt, lampsOf, lightAt, type LitPlaces } from './fireLight.ts';
import { FIREPAN_LOOK, fireGrid, windFireAt } from './windFire.ts';

const HALF = 13, grid = fireGrid(HALF);
/** One place, by where it is from the pan's rim (right, down, toward the viewer) and which way it faces. */
const place = (x: number, y: number, z: number, nx: number, ny: number, nz: number): LitPlaces => ({
  px: Int16Array.of(x), py: Int16Array.of(y), pz: Int16Array.of(z), nx: Int8Array.of(nx * 127), ny: Int8Array.of(ny * 127), nz: Int8Array.of(nz * 127), dim: new Uint8Array(1),
});
/** The mean light on a place, the wind held at `blow`, over long enough that no single flare counts. */
function mean(p: LitPlaces, blow: number): number {
  let sum = 0;
  for (let k = 0; k < 80; k++) sum += lightAt(p, 0, lampsOf(windFireAt(k * 700, grid, FIREPAN_LOOK, () => blow, 3 + (k % 4)).tones, grid), HALF);
  return sum / 80;
}

describe("the fire's light", () => {
  it('falls on what faces the fire, and less on what stands further off', () => {
    const near = mean(place(-30, -10, 0, 1, 0, 0), -1);
    expect(near).toBeGreaterThan(0.2);
    expect(mean(place(-90, -10, 0, 1, 0, 0), -1)).toBeLessThan(near * 0.7);
    expect(mean(place(-30, -10, 0, -1, 0, 0), -1)).toBe(0);
  });

  it('moves with the flame: a side is brighter when the wind blows the fire toward it', () => {
    const left = place(-26, -10, 0, 1, 0, 0);
    expect(mean(left, -1)).toBeGreaterThan(mean(left, 1) * 1.1);
  });

  it("leaves the pan's shadow straight under it, and lights the ground beside it", () => {
    expect(mean(place(0, 60, 0, 0, -1, 0), 0)).toBeLessThan(0.02);
    expect(mean(place(0, 90, 130, 0, -1, 0), 0)).toBeGreaterThan(0.05);
  });

  it('fades out in the air', () => {
    const lamps = lampsOf(windFireAt(900, grid, FIREPAN_LOOK, () => -1, 3).tones, grid);
    expect(glowAt(-6, -10, lamps, HALF)).toBeGreaterThan(glowAt(-30, -10, lamps, HALF));
    expect(glowAt(-90, -10, lamps, HALF)).toBe(0);
  });
});
