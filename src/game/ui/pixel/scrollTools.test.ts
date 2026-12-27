import { describe, expect, it } from 'vitest';
import { C } from './palette';
import { cornerDoor, cornerQuestion, scrollGear, scrollHat, scrollPiano } from './scrollTools';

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

  it('ft_1_26.AC1 the academic hat is one solid thing: no sky shows through it', () => {
    const { width, height, pixels } = scrollHat(40);
    // under the board's first painted row, down to the cap's foot, a column has no gap (the tassel hangs free at the right)
    for (let x = 1; x < 36; x++) {
      const rows = Array.from({ length: height }, (_, y) => y).filter((y) => pixels[y * width + x] !== 0);
      expect(rows.length, `column ${x}`).toBe(rows.at(-1)! - rows[0]! + 1);
    }
  });
});
