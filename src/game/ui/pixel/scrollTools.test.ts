import { describe, expect, it } from 'vitest';
import { C } from './palette';
import { cornerDoor, cornerQuestion, onSheet, scrollGear, scrollHat, scrollPiano } from './scrollTools';

describe('the things in the main menu\'s corners', () => {
  it('each is a thing with a dark line round it, on the fine grid', () => {
    for (const art of [scrollPiano(), scrollHat(), scrollGear(), cornerDoor(), cornerQuestion()]) {
      const { width, height, pixels } = art;
      expect(height).toBeLessThanOrEqual(28);
      // every painted pixel at the picture's edge, or beside a clear one, is the outline
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const p = pixels[y * width + x]!;
          const edge = x === 0 || y === 0 || x === width - 1 || y === height - 1 || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => pixels[(y + dy!) * width + x + dx!] === 0);
          if (p !== 0 && edge) expect(p).toBe(C.groove);
        }
    }
  });

  it('stands on the sheet\'s slanted line: its right side raised by the rise, its sides upright', () => {
    const art = scrollPiano(), slope = 0.14, stood = onSheet(art, slope);
    const rise = Math.round(art.width * slope);
    expect(stood.height).toBe(art.height + rise);
    const foot = (x: number, pic: typeof art) => { for (let y = pic.height - 1; y >= 0; y--) if (pic.pixels[y * pic.width + x]) return y; return -1; };
    expect(foot(0, stood)).toBe(foot(0, art) + rise);
    expect(foot(art.width - 1, stood)).toBe(foot(art.width - 1, art) + rise - Math.round((art.width - 1) * slope));
  });
});
