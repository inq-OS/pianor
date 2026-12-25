// Covers ft_1_30.AC15 (the same bar, the same fingers).
import { describe, expect, it } from 'vitest';
import { bestFingering, type FingerSlice } from './search';
import { steadyFingering } from './steady';

const EIGHTH = 240;
/** Bars of eighths for one hand, and the bar of each slice. */
function part(bars: number[][], fixed: Record<number, (1 | 2 | 3 | 4 | 5 | undefined)[]> = {}): { slices: FingerSlice[]; bars: number[] } {
  const slices = bars.flatMap((keys, bar) => keys.map((midi, i) => ({ pitches: [midi], start: (bar * 4 + i) * EIGHTH, end: (bar * 4 + i + 1) * EIGHTH, fixed: [fixed[bar]?.[i]] })));
  return { slices, bars: bars.flatMap((keys, bar) => keys.map(() => bar)) };
}
const byBar = (fingers: (number[] | null)[]) => Array.from({ length: fingers.length / 4 }, (_, bar) => fingers.slice(bar * 4, bar * 4 + 4).map((f) => f![0]).join(' '));

/** One bar three times, each after another run. */
const FIGURE = [64, 65, 67, 64];
const RETURNS = [FIGURE, [72, 74, 76, 77], FIGURE, [59, 57, 55, 53], FIGURE];

describe('the same bar, the same fingers (ft_1_30.AC15)', () => {
  it('fingers a bar that comes back as before, where the search alone does not; its last note may turn to what follows', () => {
    const { slices, bars } = part(RETURNS);
    const alone = byBar(bestFingering('RH', slices).fingers);
    expect([alone[0], alone[4]]).toEqual(['1 2 3 1', '3 4 5 3']);
    const steady = byBar(steadyFingering('RH', slices, bars).fingers);
    expect(steady[4]).toBe(steady[0]);
    expect(steady[2]!.slice(0, 5)).toBe(steady[0]!.slice(0, 5));
  });

  it('follows the bar the author fingered, and leaves a bar fingered otherwise as written', () => {
    const { slices, bars } = part(RETURNS, { 2: [2, 3, 4, 2] });
    const steady = byBar(steadyFingering('RH', slices, bars).fingers);
    expect([steady[0], steady[2], steady[4]]).toEqual(['2 3 4 2', '2 3 4 2', '2 3 4 2']);
    const two = part(RETURNS, { 2: [2, 3, 4, 2], 4: [3, undefined, undefined, undefined] });
    const other = byBar(steadyFingering('RH', two.slices, two.bars).fingers);
    expect(other[2]).toBe('2 3 4 2');
    expect(other[4]!.startsWith('3')).toBe(true);
  });

  it('gives a figure struck again in one bar the same fingers each time, those the author wrote if there are any', () => {
    const keys = [48, 53, 57, 53, 48, 53, 57, 53];
    const slices = (fixed: Record<number, 1 | 2 | 3 | 4 | 5> = {}) => keys.map((midi, i): FingerSlice => ({ pitches: [midi], start: i * EIGHTH, end: (i + 1) * EIGHTH, fixed: [fixed[i]] }));
    const bars = keys.map(() => 0);
    expect(byBar(bestFingering('LH', slices()).fingers)).toEqual(['5 2 1 2', '5 2 1 3']);
    expect(byBar(steadyFingering('LH', slices(), bars).fingers)).toEqual(['5 2 1 2', '5 2 1 2']);
    expect(byBar(steadyFingering('LH', slices({ 4: 5, 5: 3, 6: 1, 7: 3 }), bars).fingers)).toEqual(['5 3 1 3', '5 3 1 3']);
    // two ways written in one bar are both kept
    expect(byBar(steadyFingering('LH', slices({ 1: 2, 5: 3 }), bars).fingers).map((f) => f.slice(0, 3))).toEqual(['5 2', '5 3']);
  });

  it('finds the long figure before a short one across its seam, and the short one inside it', () => {
    const half = [48, 55, 59, 48, 55, 59, 55, 59];
    const slices = [...half, ...half].map((midi, i): FingerSlice => ({ pitches: [midi], start: i * EIGHTH, end: (i + 1) * EIGHTH }));
    const steady = steadyFingering('LH', slices, slices.map(() => 0)).fingers.map((f) => f![0]);
    expect(steady.slice(8)).toEqual(steady.slice(0, 8));
    expect(steady.slice(3, 6)).toEqual(steady.slice(0, 3));
  });

  it('says what the fingering costs the hand, not how far it lies from the other bars', () => {
    const { slices, bars } = part(RETURNS);
    const steady = steadyFingering('RH', slices, bars);
    expect(steady.steps.reduce((a, b) => a + b, 0)).toBeCloseTo(steady.cost);
    expect(steady.cost).toBeGreaterThanOrEqual(bestFingering('RH', slices).cost - 1e-6);
    const once = part([FIGURE, [72, 74, 76, 77]]);
    expect(steadyFingering('RH', once.slices, once.bars)).toEqual(bestFingering('RH', once.slices));
  });
});
