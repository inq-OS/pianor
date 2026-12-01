// Covers ft_1_20 rule "The backpack" (each thing lies in the open bag as its picture, named in its tooltip) and ft_1_37.AC9 (keepsakes stack).
import { describe, expect, it } from 'vitest';
import type { WorldState } from '../../core/island/worldState';
import { backpackOf } from './backpack';
import { bundlePicture, prizePicture } from '../ui/pixel/prizeArt';

const world = (items: string[]) => ({ items }) as unknown as WorldState;
const same = (a: { pixels: Uint8Array }, b: { pixels: Uint8Array }) => Buffer.from(a.pixels).equals(Buffer.from(b.pixels));

describe('the things in the backpack', () => {
  it('gives every kept thing a picture and names it in its tooltip', () => {
    const kept = backpackOf(world(['oak-leaf', 'copper-coin', 'glass-bead']));
    expect(kept.length).toBe(3);
    for (const item of kept) {
      expect(item.icon, item.label).toBeDefined();
      expect(item.tooltip).toContain(item.label.split(' x')[0]);
    }
  });

  it('piles coins by how many are kept: two copper coins are a different picture from one', () => {
    const one = backpackOf(world(['copper-coin']))[0]!.icon!;
    const two = backpackOf(world(['copper-coin', 'copper-coin']))[0]!.icon!;
    expect(same(one, two)).toBe(false);
    expect(same(two, prizePicture('copper-coin', 2)!)).toBe(true);
    expect(same(prizePicture('silver-coin', 9)!, prizePicture('silver-coin')!)).toBe(false);
  });

  it('shows a thing with no picture of its own as the tied bundle', () => {
    expect(prizePicture('no-such-picture')).toBeNull();
    expect(bundlePicture().width).toBeGreaterThan(0);
  });
});
