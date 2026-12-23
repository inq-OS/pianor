import { describe, expect, it } from 'vitest';
import { breeze, FIREPAN_LOOK, fireGrid, windFireAt } from './windFire.ts';

const grid = fireGrid(13);
const LEFT = (): number => -1, RIGHT = (): number => 1;

/** Where the fire's weight lies, in columns from the pan's middle, above the bed. */
function weight(fire: Uint8Array): number {
  let sum = 0, n = 0;
  fire.forEach((v, i) => { if (v && grid.rim - Math.floor(i / grid.w) > 5) { sum += (i % grid.w) - grid.cx; n++; } });
  return sum / n;
}

describe('the fire in a pan', () => {
  it('is the same picture for the same moment, and another a little later', () => {
    const at = (t: number) => windFireAt(t, grid, FIREPAN_LOOK, LEFT, 3);
    expect(at(1234)).toEqual(at(1234));
    expect(at(1634)).not.toEqual(at(1234));
  });

  it('leans with the wind to either side, and stands up in still air', () => {
    for (let t = 0; t < 8000; t += 1000) {
      expect(weight(windFireAt(t, grid, FIREPAN_LOOK, LEFT, 3).tones)).toBeLessThan(-2);
      expect(weight(windFireAt(t, grid, FIREPAN_LOOK, RIGHT, 3).tones)).toBeGreaterThan(2);
      expect(Math.abs(weight(windFireAt(t, grid, FIREPAN_LOOK, () => 0, 3).tones))).toBeLessThan(5);
    }
  });

  it('never jumps from one frame to the next, with small curls or big ones, while the wind turns', () => {
    for (const look of [FIREPAN_LOOK, { ...FIREPAN_LOOK, roll: 1.2, curl: 2 }]) {
      const wind = breeze(0, 1, 5);
      let last = windFireAt(0, grid, look, wind, 3).tones;
      for (let t = 16; t < 6000; t += 16) {
        const now = windFireAt(t, grid, look, wind, 3).tones;
        let changed = 0, burning = 0;
        now.forEach((v, i) => { if (v) burning++; if (v > 0 !== last[i]! > 0) changed++; });
        expect(changed / burning, `at ${t} ms`).toBeLessThan(0.27);
        last = now;
      }
    }
  });

  it('keeps sky inside its wrap: never one filled ball', () => {
    for (let t = 0; t < 8000; t += 500) {
      const fire = windFireAt(t, grid, FIREPAN_LOOK, LEFT, 3).tones;
      let sky = 0;
      for (let y = grid.rim - 20; y < grid.rim - 6; y++) for (let x = grid.cx - 4; x < grid.cx + 13; x++) if (!fire[y * grid.w + x]) sky++;
      expect(sky).toBeGreaterThan(14 * 17 * 0.35);
    }
  });
});
