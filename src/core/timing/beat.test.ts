import { describe, expect, it } from 'vitest';
import { fitBeat, fitHeardBeat, nextBeat, refitBeat, wrapToBeat } from './beat';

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

/** Onsets as `findOnsets` gives them: one closer than the least gap to the one kept before it is left out. */
function withGap(onsets: readonly number[]): (minGapMs: number) => number[] {
  return (minGapMs) => {
    const out: number[] = [];
    for (const t of onsets) if (out.length === 0 || t - out.at(-1)! >= minGapMs) out.push(t);
    return out;
  };
}

describe('the beat of a metronome heard by the microphone (ft_Y_27 rule 3)', () => {
  it('a metronome heard with an echo of each click still gives its beat (synthetic)', () => {
    // 120 BPM from 1000 ms, each click heard again 180 ms later: 32 onsets in 8 s, as the first real run heard
    const clicks = Array.from({ length: 16 }, (_, i) => 1000 + i * 500 + (i % 3) * 0.5);
    const onsets = clicks.flatMap((t) => [t, t + 180]);
    expect(fitBeat(withGap(onsets)(150))).toBeNull();
    const heard = fitHeardBeat(withGap(onsets));
    expect(heard?.fit.bpm).toBe(120);
    expect(Math.abs(wrapToBeat(heard!.fit.phaseMs - 1000, 500))).toBeLessThan(2);
    expect(heard?.onsets).toHaveLength(16);
  });

  it('clean clicks keep the least gap and every click (synthetic)', () => {
    const clicks = Array.from({ length: 12 }, (_, i) => 200 + i * 600);
    expect(fitHeardBeat(withGap(clicks))?.onsets).toHaveLength(12);
    expect(fitHeardBeat(withGap(clicks))?.fit.bpm).toBe(100);
  });

  it('noise with no beat gives none (synthetic)', () => {
    const noise = [0, 130, 410, 700, 760, 1300, 1490, 2100, 2240, 2900, 3010, 3700, 4150, 4300, 5000, 5333];
    expect(fitHeardBeat(withGap(noise))).toBeNull();
  });
});
