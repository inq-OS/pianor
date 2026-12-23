import { describe, expect, it } from 'vitest';
import { WRAP_LATE_MS, lapClicksFromMs, nextLapStartMs } from './nextLap';

describe('the next lap of a looped section (core_03.AC4)', () => {
  it('core_03.AC4 starts on the beat where the lap ends, told before it or a slow picture after it', () => {
    expect(nextLapStartMs(4800, 5000)).toBe(5000);
    expect(nextLapStartMs(5350, 5000)).toBe(5000);
  });

  it('starts now after a long stop, and with no clock running', () => {
    expect(nextLapStartMs(5001 + WRAP_LATE_MS, 5000)).toBe(5001 + WRAP_LATE_MS);
    expect(nextLapStartMs(5350, null)).toBe(5350);
  });

  it('core_03.AC4 clicks on from the first beat the lap before has not placed: none lost, none twice', () => {
    expect(lapClicksFromMs(5000, null, 500)).toBe(5000);
    // its beats up to the end are not all placed, or all of them: the lap's first beat is the lap's own
    expect(lapClicksFromMs(5000, 4500, 500)).toBe(5000);
    expect(lapClicksFromMs(5000, 5000.2, 500)).toBe(5000);
    // the first beat is placed: the lap goes on from its second, also at a ramp's faster or slower beat
    for (const secondMs of [450, 500, 550]) {
      const from = lapClicksFromMs(5000, 5500, secondMs);
      expect(from).toBeGreaterThan(5000);
      expect(from).toBeLessThanOrEqual(5000 + secondMs);
    }
  });
});
