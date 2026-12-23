import { describe, expect, it } from 'vitest';
import { WRAP_LATE_MS, nextLapStartMs } from './nextLap';

describe('the next lap of a looped section (core_03.AC4)', () => {
  it('core_03.AC4 starts on the beat where the lap ends, told before it or a slow picture after it', () => {
    expect(nextLapStartMs(4800, 5000)).toBe(5000);
    expect(nextLapStartMs(5350, 5000)).toBe(5000);
  });

  it('starts now after a long stop, and with no clock running', () => {
    expect(nextLapStartMs(5001 + WRAP_LATE_MS, 5000)).toBe(5001 + WRAP_LATE_MS);
    expect(nextLapStartMs(5350, null)).toBe(5350);
  });
});
