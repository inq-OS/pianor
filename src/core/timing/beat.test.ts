import { describe, expect, it } from 'vitest';
import { fitBeat, nextBeat, refitBeat, wrapToBeat } from './beat';

/** Taps on a beat of `bpm` from `phase`, each moved by the jitter given. */
const taps = (bpm: number, phase: number, jitter: readonly number[]) => jitter.map((j, k) => phase + k * (60_000 / bpm) + j);

describe('the metronome match beat', () => {
  it('ft_Y_27.AC3 finds the whole BPM and the phase from uneven taps', () => {
    const fit = fitBeat(taps(100, 5000, [12, -9, 4, -15, 8, 0, -6, 11, -3, 7, -12, 5]))!;
    expect(fit.bpm).toBe(100);
    expect(fit.periodMs).toBe(600);
    expect(fit.phaseMs).toBeCloseTo(5000, -1);
    expect(fit.used).toBe(12);
  });

  it('ft_Y_27.AC3 leaves out a slipped tap and counts a skipped beat as two', () => {
    const t = taps(90, 1000, [0, 3, -2, 1, 250, -1, 2, 0, -3, 1]);
    const skipped = [...t.slice(0, 6), ...t.slice(7)];
    const fit = fitBeat(skipped)!;
    expect(fit.bpm).toBe(90);
    expect(fit.used).toBe(8);
    expect(Math.abs(fit.phaseMs - 1000)).toBeLessThan(3);
  });

  it('ft_Y_27.AC3 needs eight taps and a beat in range', () => {
    expect(fitBeat(taps(100, 0, [0, 0, 0, 0, 0, 0, 0]))).toBeNull();
    expect(fitBeat(taps(20, 0, [0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull();
    expect(refitBeat(taps(100, 0, [0, 0, 0, 0, 0, 0, 0, 0]), 101)!.bpm).toBe(101);
    expect(refitBeat([1, 2], 100)).toBeNull();
  });

  it('wraps an offset into half a beat either side and finds the next beat', () => {
    expect(wrapToBeat(650, 600)).toBe(50);
    expect(wrapToBeat(-50, 600)).toBe(-50);
    expect(wrapToBeat(590, 600)).toBe(-10);
    expect(nextBeat(1001, 400, 600)).toBe(1600);
    expect(nextBeat(1000, 400, 600)).toBe(1000);
  });
});
