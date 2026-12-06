import { describe, expect, it } from 'vitest';
import { inharmonicity, keyHz, partialHz } from './keys';

describe('piano keys and their partials (ft_Y_25)', () => {
  it('puts A4 at the tuning and every octave at twice the frequency', () => {
    expect(keyHz(69)).toBe(440);
    expect(keyHz(69, 442)).toBe(442);
    expect(keyHz(81)).toBeCloseTo(880, 6);
    expect(keyHz(60)).toBeCloseTo(261.626, 2);
  });

  it('stretches the partials of a stiff string above the plain harmonics, more for higher partials', () => {
    const f0 = keyHz(60);
    expect(partialHz(60, 1)).toBeGreaterThan(f0);
    expect(partialHz(60, 1)).toBeLessThan(f0 * 1.001);
    expect(partialHz(60, 10) / (10 * f0)).toBeGreaterThan(partialHz(60, 2) / (2 * f0));
  });

  it('makes the treble stiffer than the middle', () => {
    expect(inharmonicity(96)).toBeGreaterThan(inharmonicity(60));
    expect(inharmonicity(60)).toBeGreaterThan(0);
  });
});
