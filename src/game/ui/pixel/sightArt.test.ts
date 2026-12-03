import { describe, expect, it } from 'vitest';
import { OPTION_SIZE, PIN_CELL_SIZE } from './bubbleArt';
import { C } from './palette';
import { SIGHT_ICONS, eyeOverStaff } from './sightArt';
import { STAND_ART } from './standArt';

const count = (pixels: Uint8Array, colour: number) => pixels.filter((p) => p === colour).length;

describe("First sight's pictures (ft_1_49)", () => {
  it('every picture fits a cell of the strip and an option of the bubble', () => {
    for (const [id, icon] of Object.entries(SIGHT_ICONS)) {
      expect(icon.height, id).toBeLessThanOrEqual(Math.min(PIN_CELL_SIZE.h, OPTION_SIZE) - 4);
      expect(icon.width, id).toBeLessThanOrEqual(Math.min(PIN_CELL_SIZE.w, OPTION_SIZE) - 4);
    }
  });

  it("the stand's eye over a staff fills its 64 x 48 with a white eye, a blue iris and a sheet, with clear round it", () => {
    const picture = eyeOverStaff();
    expect([picture.width, picture.height]).toEqual([STAND_ART.w, STAND_ART.h]);
    expect(picture.pixels.length - count(picture.pixels, C.clear)).toBeGreaterThan(picture.pixels.length * 0.35);
    expect(count(picture.pixels, C.clear)).toBeGreaterThan(0);
    for (const colour of [C.white, C.blue, C.cream, C.ink]) expect(count(picture.pixels, colour)).toBeGreaterThan(10);
  });

  it("the eye's rim is its own colour gone dark, never a black line round all of it", () => {
    const { width, height, pixels } = eyeOverStaff();
    let edge = 0, black = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const c = pixels[y * width + x]!;
      if (c === C.clear) continue;
      const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => x + dx! < 0 || x + dx! >= width || y + dy! < 0 || y + dy! >= height || pixels[(y + dy!) * width + x + dx!] === C.clear);
      if (!open) continue;
      edge++;
      if (c === C.ink) black++;
    }
    expect(black / edge).toBeLessThan(0.25);
  });
});
