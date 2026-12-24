// Covers ft_Y_25.AC1: the bands the listener's detector reads.
import { describe, expect, it } from 'vitest';
import { BAND_FRAME, Bands, BANDS, BANDS_PER_KEY, FIRST_BAND_MIDI } from './bands';
import { Fft, hann } from './fft';
import { keyHz } from './keys';

const tone = (hz: number, rate: number, level = 1): Float64Array => {
  const window = hann(BAND_FRAME);
  return new Fft(BAND_FRAME).magnitudes(window.map((w, i) => w * level * Math.sin((2 * Math.PI * hz * i) / rate)));
};
const highest = (bands: Float32Array) => bands.indexOf(Math.max(...bands));

describe('the bands of a spectrum (ft_Y_25)', () => {
  it.each([44_100, 48_000])('puts a key in its own band at %i samples a second', (rate) => {
    const bands = new Bands(rate);
    for (const midi of [57, 60, 76, 96]) expect(Math.abs(highest(bands.of(tone(keyHz(midi), rate))) - (midi - FIRST_BAND_MIDI) * BANDS_PER_KEY)).toBeLessThanOrEqual(1);
  });

  it('reads -1 for silence and a step of 0.4 for each tenfold of the level', () => {
    const bands = new Bands(48_000);
    expect([...bands.of(new Float64Array(BAND_FRAME / 2 + 1))]).toEqual(new Array(BANDS).fill(-1));
    const at = (69 - FIRST_BAND_MIDI) * BANDS_PER_KEY;
    const loud = bands.of(tone(440, 48_000, 0.5))[at]!;
    expect(loud - bands.of(tone(440, 48_000, 0.05))[at]!).toBeCloseTo(0.4, 2);
    expect(loud).toBeLessThan(1);
  });
});
