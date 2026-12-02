// Covers ft_Y_21 rule 6 (the snippet's goal slab: gold once the goal is reached).
import { describe, expect, it } from 'vitest';
import { C } from '../ui/pixel/palette';
import { goalPlate } from './errandsArt';

describe('the goal slab of a snippet row (ft_Y_21)', () => {
  it('ft_Y_21 is dark in ink while the goal is ahead and rimmed in gold once it is reached, at any scale', () => {
    for (const unit of [1, 2]) {
      const ahead = goalPlate(30, 12, false, unit), reached = goalPlate(30, 12, true, unit);
      expect([reached.width, reached.height]).toEqual([30 * unit, 12 * unit]);
      expect(ahead.pixels.includes(C.gold)).toBe(false);
      expect(ahead.pixels.includes(C.goldDark)).toBe(false);
      expect(reached.pixels.includes(C.gold) && reached.pixels.includes(C.goldDark)).toBe(true);
      // the same slab otherwise: only its colours change
      expect(reached.pixels.map((p) => (p === 0 ? 0 : 1)).join()).toBe(ahead.pixels.map((p) => (p === 0 ? 0 : 1)).join());
      // the rim is one art pixel thick whatever the scale, the four corners off
      expect(ahead.pixels[0]).toBe(C.clear);
      expect(ahead.pixels[unit * ahead.width + unit * 3]).toBe(C.umberLight);
    }
  });
});
