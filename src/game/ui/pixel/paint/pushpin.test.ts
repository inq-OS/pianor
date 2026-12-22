// Covers ft_1_67.AC6 (the pin's picture).
import { describe, expect, it } from 'vitest';
import { SPOT_STAGES } from '../../../../core/learn/spots';
import { ART_DETAIL } from '../../../../core/layout/frame';
import { MISTAKE_PIN } from '../../../../core/layout/pieceMap';
import { paintPushpin, PUSHPIN, pushpinPalette } from './pushpin';

describe('the pushpin on the piece map (ft_1_67 rule 10)', () => {
  it('ft_1_67.AC6 stands on its tip, the head on top, no bigger than the place the map keeps for it', () => {
    for (const size of ['map', 'tucked'] as const) {
      const pin = paintPushpin(size);
      const row = (y: number) => Array.from(pin.pixels.slice(y * pin.width, (y + 1) * pin.width)).filter((p) => p !== 0).length;
      expect(pin.height).toBe(PUSHPIN[size].h);
      expect(row(pin.height - 1)).toBe(1);
      expect(row(Math.round(PUSHPIN[size].r))).toBeGreaterThan(PUSHPIN[size].r);
    }
    expect(paintPushpin('map').height).toBeLessThanOrEqual(MISTAKE_PIN.tall * ART_DETAIL);
  });

  it('ft_1_67.AC6 has a head of its own colour for each stage, darker at night', () => {
    const heads = SPOT_STAGES.map((stage) => pushpinPalette(stage, 'day')[3]);
    expect(new Set(heads).size).toBe(SPOT_STAGES.length);
    expect(pushpinPalette('notes', 'night')[3]).toBeLessThan(pushpinPalette('notes', 'day')[3]!);
  });
});
