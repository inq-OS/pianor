import { describe, expect, it } from 'vitest';
import fisherman from '../../../../../content/actors/fisherman.json';
import traveller from '../../../../../content/actors/traveller.json';
import type { RgbaArt } from '../PixelObjects';
import { mapWalkerFrames } from './mapWalker';

describe('the small walker on the map (ft_1_24.AC5)', () => {
  it('ft_1_24.AC5 has two looks of one size, in the colours of its own figure, under the light of the hour', () => {
    const [stride, pass] = mapWalkerFrames(fisherman.template.features, 'day') as [RgbaArt, RgbaArt];
    expect([stride.width, stride.height]).toEqual([pass.width, pass.height]);
    expect(stride.rgba).not.toEqual(pass.rgba);
    // the feet stand on the last row
    for (const { width, height, rgba } of [stride, pass]) expect(rgba.subarray((height - 1) * width * 4).some((v) => v > 0)).toBe(true);
    expect(mapWalkerFrames(traveller.template.features, 'day')[0]!.rgba).not.toEqual(stride.rgba);
    expect(mapWalkerFrames(fisherman.template.features, 'night')[0]!.rgba).not.toEqual(stride.rgba);
  });
});
