// Covers ft_Y_25.AC2, ft_Y_25.AC3 at the level of one struck moment, on synthetic piano sound (testTones.ts).
import { describe, expect, it } from 'vitest';
import { Fft, hann } from './fft';
import { keysStruck, PITCH_FRAME } from './pitch';
import { renderTones, type ToneNote } from './testTones';

const RATE = 48_000;
const fft = new Fft(PITCH_FRAME);
const window = hann(PITCH_FRAME);

function spectrum(samples: Float32Array, from: number): Float64Array {
  return fft.magnitudes(Float64Array.from({ length: PITCH_FRAME }, (_, i) => (samples[from + i] ?? 0) * window[i]!));
}

/** What the listener hears struck at 0.5 s, with `earlier` notes already sounding. */
function heard(struck: number[], awaited: number[] = [], earlier: ToneNote[] = []): number[] {
  const at = 0.5;
  const sound = renderTones([...earlier, ...struck.map((midi) => ({ midi, at }))], 1, RATE);
  const onset = at * RATE;
  const pre = spectrum(sound, onset - PITCH_FRAME - 512);
  const post = spectrum(sound, onset);
  return keysStruck(pre, post, { sampleRate: RATE, awaited }).map((k) => k.midi);
}

describe('which keys were struck (ft_Y_25)', () => {
  it.each([36, 43, 48, 55, 60, 64, 69, 76, 81, 88, 96])('hears key %i alone as itself', (midi) => {
    expect(heard([midi])).toEqual([midi]);
  });

  it('ft_Y_25.AC3 hears a key an octave from the awaited one in its own octave', () => {
    expect(heard([60], [72])).toEqual([60]);
    expect(heard([72], [60])).toEqual([72]);
    expect(heard([48], [60])).toEqual([48]);
  });

  it('hears the neighbour key, not the awaited one', () => {
    expect(heard([61], [60])).toEqual([61]);
    expect(heard([59], [60])).toEqual([59]);
  });

  it('hears a chord', () => {
    expect(heard([60, 64, 67], [60, 64, 67])).toEqual([60, 64, 67]);
    expect(heard([57, 60, 64])).toEqual([57, 60, 64]);
  });

  it('hears a bass note under a chord that holds its octave', () => {
    expect(heard([48, 60, 64, 67], [48, 60, 64, 67])).toEqual([48, 60, 64, 67]);
  });

  it('ft_Y_25.AC2 reports the chord played, never the awaited one', () => {
    expect(heard([62, 65, 69], [60, 64, 67])).toEqual([62, 65, 69]);
  });

  it('ft_Y_25.AC2 invents nothing from the awaited keys when nothing was struck', () => {
    expect(heard([], [60, 64, 67])).toEqual([]);
  });

  it('hears a soft note and a piano tuned a little sharp', () => {
    const sound = renderTones([{ midi: 67, at: 0.5, level: 0.01 }, { midi: 52, at: 0.5, level: 0.03 }], 1, RATE, 0.0005, 443);
    const onset = 0.5 * RATE;
    expect(keysStruck(spectrum(sound, onset - PITCH_FRAME - 512), spectrum(sound, onset), { sampleRate: RATE, awaited: [] }).map((k) => k.midi)).toEqual([52, 67]);
  });

  it('hears nothing in the noise of a room', () => {
    const sound = renderTones([], 1, RATE, 0.01);
    expect(keysStruck(spectrum(sound, 10_000), spectrum(sound, 24_000), { sampleRate: RATE, awaited: [60] })).toEqual([]);
  });

  it('leaves out a key that was already sounding and hears only the new one', () => {
    expect(heard([64], [64], [{ midi: 60, at: 0.1 }])).toEqual([64]);
  });
});
