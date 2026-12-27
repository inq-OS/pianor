// Covers ft_1_39.AC12: the numbered hands beside the keyboard.
import { describe, expect, it } from 'vitest';
import { HAND_UNITS, handPicture } from './handPicture';

const box = { x: 10, y: 20, h: 40 };

describe('the numbered hands', () => {
  it('ft_1_39.AC12 numbers from the thumb: left to right in the right hand, right to left in the left', () => {
    const tips = (hand: 'R' | 'L') => handPicture(hand, box).fingers.map((f) => f.tip.x);
    expect(handPicture('R', box).fingers.map((f) => f.finger)).toEqual([1, 2, 3, 4, 5]);
    expect(tips('R')).toEqual([...tips('R')].sort((a, b) => a - b));
    expect(tips('L')).toEqual([...tips('L')].sort((a, b) => b - a));
  });

  it('stays in its box, and no two tips touch', () => {
    for (const hand of ['R', 'L'] as const) {
      const { fingers, width } = handPicture(hand, box);
      const right = box.x + (HAND_UNITS.w * box.h) / HAND_UNITS.h;
      for (const { tip } of fingers) {
        expect(tip.x - width / 2).toBeGreaterThanOrEqual(box.x);
        expect(tip.x + width / 2).toBeLessThanOrEqual(right);
        expect(tip.y - width / 2).toBeGreaterThanOrEqual(box.y);
      }
      fingers.slice(1).forEach((f, i) => expect(Math.hypot(f.tip.x - fingers[i]!.tip.x, f.tip.y - fingers[i]!.tip.y)).toBeGreaterThan(width));
    }
  });
});
