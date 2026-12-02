import { describe, expect, it } from 'vitest';
import { renderGameTitle } from './title';

describe("the game's name, drawn (d321)", () => {
  it("draws the game's name with its clef, standing on a shadow", () => {
    const pic = renderGameTitle(120);
    // wider than tall, and the clef's tail and the spikes reach well under the line
    expect(pic.width).toBeGreaterThan(pic.height * 2);
    expect(pic.height - pic.origin.y).toBeGreaterThan(120 * 0.35);
    // the shadow is near-black and opaque somewhere, the body is red
    let shadow = 0,
      red = 0;
    for (let i = 0; i < pic.rgba.length; i += 4) {
      const [r, g, b, a] = [pic.rgba[i]!, pic.rgba[i + 1]!, pic.rgba[i + 2]!, pic.rgba[i + 3]!];
      if (a < 250) continue;
      if (r < 40 && g < 30 && b < 30) shadow++;
      if (r > 180 && g < 110 && b < 90) red++;
    }
    expect(shadow).toBeGreaterThan(500);
    expect(red).toBeGreaterThan(shadow);
  });
});
