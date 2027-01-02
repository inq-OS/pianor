import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { turnSeen, unpackLeg, type PackedLeg } from './pierPack.ts';

const deflated = (...bytes: number[]): string => deflateRawSync(Uint8Array.from(bytes)).toString('base64');
const LEG: PackedLeg = { w: 3, h: 2, turns: [deflated(1, 2, 3, 4, 5, 6), deflated(7, 7, 7, 7, 7, 7)], warm: [deflated(0, 0, 60, 0, 61, 0), deflated(0, 0, 0, 0, 0, 0)] };

describe('a leg of the walk round the pier\'s platform as it travels to the game (ft_1_19.AC17)', () => {
  it('ft_1_19.AC17 comes out as it was painted, turn for turn', async () => {
    const leg = await unpackLeg(LEG);
    expect(leg.map(({ width, height, pixels }) => [width, height, [...pixels]])).toEqual([[3, 2, [1, 2, 3, 4, 5, 6]], [3, 2, [7, 7, 7, 7, 7, 7]]]);
  });

  it('ft_1_19.AC17 shows the fire\'s light on it only while the fire burns, and leaves the picture itself as it is', async () => {
    const [first, second] = await unpackLeg(LEG);
    expect([...turnSeen(first!, true).pixels]).toEqual([1, 2, 60, 4, 61, 6]);
    expect([...turnSeen(first!, false).pixels]).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...turnSeen(second!, true).pixels]).toEqual([7, 7, 7, 7, 7, 7]);
  });
});
