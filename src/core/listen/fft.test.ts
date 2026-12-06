import { describe, expect, it } from 'vitest';
import { Fft, hann } from './fft';

describe('the spectrum of a frame (ft_Y_25)', () => {
  it('finds a sine in the bin of its frequency', () => {
    const size = 1024;
    const rate = 48_000;
    const fft = new Fft(size);
    const bin = 37;
    const frame = Float64Array.from({ length: size }, (_, i) => Math.sin((2 * Math.PI * bin * i) / size));
    const mags = fft.magnitudes(frame);
    expect(mags.length).toBe(size / 2 + 1);
    const peak = mags.indexOf(Math.max(...mags));
    expect(peak).toBe(bin);
    expect(mags[peak]).toBeCloseTo(size / 2, 3);
    expect((peak * rate) / size).toBeCloseTo(1734.375, 3);
  });

  it('refuses a size that is not a power of two', () => {
    expect(() => new Fft(1000)).toThrow();
  });

  it('makes a Hann window that is zero at the ends and one in the middle', () => {
    const w = hann(8);
    expect(w[0]).toBeCloseTo(0, 9);
    expect(w[4]).toBeCloseTo(1, 9);
  });
});
