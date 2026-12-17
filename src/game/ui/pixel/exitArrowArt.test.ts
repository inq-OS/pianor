import { describe, expect, it } from 'vitest';
import { EXIT_WAYS } from '../../../core/scene/scene';
import { inkBounds } from './bitmap';
import { EXIT_ARROWS } from './exitArrowArt';
import { C } from './palette';

/** The middle of the white cells: an arrow's head is heavier than its shaft, so the middle leans the way it points. */
function whiteMiddle(way: keyof typeof EXIT_ARROWS): { x: number; y: number } {
  const b = EXIT_ARROWS[way];
  let sx = 0, sy = 0, n = 0;
  b.pixels.forEach((p, i) => { if (p === C.white) { sx += i % b.width; sy += Math.floor(i / b.width); n++; } });
  return { x: sx / n - (b.width - 1) / 2, y: sy / n - (b.height - 1) / 2 };
}

describe('the exit arrows (ft_1_24.AC9)', () => {
  it('ft_1_24.AC9 every way has an arrow, white inside an ink outline, that leans the way it points', () => {
    for (const way of EXIT_WAYS) {
      const b = EXIT_ARROWS[way];
      expect(inkBounds(b), way).not.toBeNull();
      expect(b.pixels.includes(C.white) && b.pixels.includes(C.ink), way).toBe(true);
      const m = whiteMiddle(way);
      if (way.endsWith('right')) expect(m.x, way).toBeGreaterThan(0);
      if (way.endsWith('left')) expect(m.x, way).toBeLessThan(0);
      if (way.startsWith('down')) expect(m.y, way).toBeGreaterThan(0);
      if (way.startsWith('up')) expect(m.y, way).toBeLessThan(0);
    }
  });
});
