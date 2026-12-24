import { describe, expect, it } from 'vitest';
import { pianoPicture } from './pianoPicture';

const BOX = { x: 10, y: 20, w: 260, h: 30 };

describe('the piano setup picture', () => {
  it.each([[21, 108], [36, 96], [48, 72], [37, 97]])('ft_1_88.AC1 every key from %i to %i is drawn once, inside the box', (low, high) => {
    const keys = pianoPicture(low, high, BOX);
    expect(keys.map((k) => k.midi).sort((a, b) => a - b)).toEqual(Array.from({ length: high - low + 1 }, (_, i) => low + i));
    for (const { rect } of keys) {
      expect(rect.x).toBeGreaterThanOrEqual(BOX.x - 1e-6);
      expect(rect.x + rect.w).toBeLessThanOrEqual(BOX.x + BOX.w + 1e-6);
    }
  });

  it('ft_1_88.AC1 a black key lies over the line between its neighbours', () => {
    const keys = pianoPicture(60, 72, BOX);
    const at = (midi: number) => keys.find((k) => k.midi === midi)!.rect;
    expect(at(61).x + at(61).w / 2).toBeCloseTo(at(62).x);
  });
});
