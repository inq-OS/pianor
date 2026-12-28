// Covers ft_1_19.AC15: the lighthouse's foot in the parts the game moves apart.
import { describe, expect, it } from 'vitest';
import { LIGHTHOUSE_FOOT_DEPTH, LIGHTHOUSE_FOOT_FINE, LIGHTHOUSE_GULLS, LIGHTHOUSE_TOP } from '../../../../core/layout/lighthouseFoot.ts';
import { packFoot, unpackFoot } from './footPack.ts';
import { footStill, paintFoot } from './footPicture.ts';

const { w, h } = LIGHTHOUSE_FOOT_FINE;

describe.each(['doors', 'back'] as const)('the lighthouse\'s foot, the %s side (ft_1_19.AC15)', (side) => {
  const picture = paintFoot('day', side), whole = picture.frames[0]!, { fore } = picture, front = fore.frames[0]!;
  const before = (x: number, y: number): number => (x < fore.x || y < fore.y || x >= fore.x + front.width || y >= fore.y + front.height ? 0 : front.pixels[(y - fore.y) * front.width + x - fore.x]!);

  it('fills the first screen with wall and ground from side to side, no sky in it', () => {
    const sky = new Set(whole.pixels.subarray(0, w * 100));
    let bare = 0;
    for (let i = LIGHTHOUSE_FOOT_DEPTH * w; i < w * h; i++) if (sky.has(whole.pixels[i]!)) bare++;
    expect(whole).toMatchObject({ width: w, height: h });
    expect(bare / (w * (h - LIGHTHOUSE_FOOT_DEPTH))).toBeLessThan(0.01);
  });

  it('keeps the tower before the clouds and the gulls: down to where they come, what stands there is laid over them as it is painted', () => {
    const reach = Math.max(LIGHTHOUSE_GULLS.y + LIGHTHOUSE_GULLS.h, ...picture.clouds.map((c) => c.y + c.bitmap.height));
    expect(before(w / 2, LIGHTHOUSE_TOP + 200)).toBeGreaterThan(0);
    expect(before(20, LIGHTHOUSE_TOP + 20)).toBe(0);
    for (let y = 0; y < reach; y += 7) for (let x = 0; x < w; x += 5) {
      const c = before(x, y);
      if (c) expect(c).toBe(whole.pixels[y * w + x]);
    }
  });

  it('keeps the dome and the bell in the screen one sees looking up', () => {
    let dome = 0;
    while (!before(w / 2, dome)) dome++;
    expect(dome).toBeGreaterThan(LIGHTHOUSE_TOP + 15);
    expect(dome).toBeLessThan(LIGHTHOUSE_TOP + 60);
  });

  it('has the yellow flowers apart, in bunches in one lower corner, clear of the middle where one walks', () => {
    expect(picture.flowers.bunches.length).toBeGreaterThan(2);
    for (const { x, y, frames } of [...picture.flowers.bunches, picture.flowers.leaves]) {
      expect(y).toBeGreaterThan(LIGHTHOUSE_FOOT_DEPTH + 180);
      expect(side === 'doors' ? x : w - x - frames[0]!.width).toBeGreaterThan(w * 0.75);
    }
  });

  it('comes out of its packed form as it was painted', () => {
    expect(footStill(unpackFoot(packFoot(picture)))).toEqual(footStill(picture));
  });
});
