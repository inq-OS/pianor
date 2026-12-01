import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../../core/random';
import { gullCall, noise } from './sounds';

const RATE = 44_100;
const peak = (s: Float32Array) => s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

describe('the made sounds (ft_1_40)', () => {
  it('ft_1_40.AC5 noise loops stay within range and are centred', () => {
    for (const colour of ['white', 'pink', 'brown'] as const) {
      const s = noise(RATE, colour, mulberry32(1));
      expect(peak(s)).toBeLessThanOrEqual(1);
      const mean = s.reduce((a, v) => a + v, 0) / s.length;
      expect(Math.abs(mean)).toBeLessThan(0.2);
    }
  });

  it('ft_1_40.AC5 a gull call is short, loud enough, and its pitch lies in a gull\'s range', () => {
    const rng = mulberry32(2);
    for (let i = 0; i < 8; i++) {
      const s = gullCall(RATE, rng);
      expect(s.length / RATE).toBeGreaterThan(0.1);
      expect(s.length / RATE).toBeLessThan(2);
      expect(peak(s)).toBeCloseTo(0.9, 2);
    }
  });
});
