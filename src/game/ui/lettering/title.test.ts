import { describe, expect, it } from 'vitest';
import { renderGameTitle } from './title';

describe("the game's name, drawn (d321)", () => {
  it("draws the game's name with its clef, standing on a shadow", () => {
    const pic = renderGameTitle(120);
    // wider than tall, and the clef's tail and the spikes reach well under the line
    expect(pic.width).toBeGreaterThan(pic.height * 2);
    expect(pic.height - pic.origin.y).toBeGreaterThan(120 * 0.35);
    // a brass face, a dark slab side and outline behind it, and gold sparkles
    let dark = 0,
      brass = 0,
      gold = 0;
    for (let i = 0; i < pic.rgba.length; i += 4) {
      const [r, g, b, a] = [pic.rgba[i]!, pic.rgba[i + 1]!, pic.rgba[i + 2]!, pic.rgba[i + 3]!];
      if (a < 250) continue;
      if (r < 80 && g < 55 && b < 30) dark++;
      if (r > 150 && g > 100 && b < 120 && r > b + 60) brass++;
      if (r > 200 && g > 180 && b < 160) gold++;
    }
    expect(dark).toBeGreaterThan(2000);
    expect(brass).toBeGreaterThan(dark);
    expect(gold).toBeGreaterThan(20);
  });
});
