import { describe, expect, it } from 'vitest';
import { promptStart } from './promptStart';

const RATE = 10_000;
/** `quietMs` of a faint noise, then a loud steady tone (synthetic). */
const recording = (quietMs: number, faint = 0.01, ms = 300): Float32Array => Float32Array.from({ length: (ms * RATE) / 1000 }, (_, i) => (i < (quietMs * RATE) / 1000 ? faint : 0.5) * (i % 2 === 0 ? 1 : -1));

describe('promptStart (ft_0_07.AC5)', () => {
  it('ft_0_07.AC5 starts a recording 2 ms before its sound, whatever quiet it begins with', () => {
    expect(promptStart([recording(8)], RATE)).toBeCloseTo(0.006, 6);
    expect(promptStart([recording(16)], RATE)).toBeCloseTo(0.014, 6);
  });

  it('fades in over those 2 ms from nothing, and leaves the sound itself as recorded', () => {
    const channel = recording(10);
    promptStart([channel], RATE);
    const at = (ms: number) => Math.abs(channel[(ms * RATE) / 1000]!);
    expect(at(8)).toBe(0);
    expect(at(9)).toBeCloseTo(0.005, 6);
    expect(channel.slice(100)).toEqual(recording(10).slice(100));
  });

  it('goes by the channel that sounds first', () => {
    expect(promptStart([recording(16), recording(8)], RATE)).toBeCloseTo(0.006, 6);
  });

  it('starts at the beginning when the sound does, or when there is no sound', () => {
    const loud = recording(0);
    expect(promptStart([loud], RATE)).toBe(0);
    expect(loud).toEqual(recording(0));
    expect(promptStart([recording(1)], RATE)).toBe(0);
    expect(promptStart([new Float32Array(500)], RATE)).toBe(0);
    expect(promptStart([], RATE)).toBe(0);
  });
});
