// Covers ft_1_29.AC9: how even the tempo of a scale or triad was.
import { describe, expect, it } from 'vitest';
import { beatTimes, evenPercent, MIN_BEAT_TIMES, spreadOf, type Onset } from './evenness';

const at = (times: number[]): Onset[] => times.map((ms, i) => ({ ms, beats: i }));

const beatSpread = (onsets: readonly Onset[]) => spreadOf(beatTimes(onsets));

describe('the spread of beat times', () => {
  it('ft_1_29.AC9 is 0 for a metronome, whatever the tempo', () => {
    expect(beatSpread(at([0, 500, 1000, 1500, 2000]))).toBe(0);
    expect(beatSpread(at([0, 900, 1800, 2700]))).toBe(0);
  });

  it('ft_1_29.AC9 grows as the beats grow uneven, as the spread of beat times over their mean', () => {
    const careful = beatSpread(at([0, 500, 1100, 1550, 2100, 2550]))!;
    const stopping = beatSpread(at([0, 300, 1500, 1800, 3000, 3300]))!;
    expect(careful).toBeGreaterThan(0);
    expect(careful).toBeLessThan(0.2);
    expect(stopping).toBeGreaterThan(0.5);
  });

  it('ft_1_29.AC9 reads the time of one beat, so a rest or a long note in the chart is not unevenness', () => {
    // a note, a note, then the chord two beats on
    expect(beatSpread([{ ms: 0, beats: 0 }, { ms: 500, beats: 1 }, { ms: 1000, beats: 2 }, { ms: 2000, beats: 4 }])).toBe(0);
  });

  it('ft_1_29.AC9 says nothing from fewer than the least beat times', () => {
    expect(MIN_BEAT_TIMES).toBe(3);
    expect(beatSpread(at([0, 500, 1000]))).toBeNull();
    expect(beatSpread([])).toBeNull();
  });

  it('ft_1_29.AC9 skips two moments with no time or place between them', () => {
    expect(beatSpread([{ ms: 0, beats: 0 }, { ms: 0, beats: 1 }, { ms: 500, beats: 1 }, { ms: 1000, beats: 2 }, { ms: 1500, beats: 3 }])).toBeNull();
  });
});

describe('evenPercent', () => {
  it('ft_1_29.AC9 is 100 for a metronome, falls with the spread and is 0 from a spread of 1', () => {
    expect(evenPercent(0)).toBe(100);
    expect(evenPercent(0.25)).toBe(75);
    expect(evenPercent(1)).toBe(0);
    expect(evenPercent(3)).toBe(0);
    expect(evenPercent(null)).toBeNull();
  });
});
