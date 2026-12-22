// Covers ft_1_35.AC8: the teacher's target per piece and the sore bars on the teacher's view (rules 10, 12, 18).
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import type { Chart } from '../chart';
import { learnProgressSchema, START_PROGRESS, type LearnProgress } from '../learn/progress';
import { MIN_TEMPO_PERCENT } from './director';
import { startTempoProgress } from './progress';
import { soreBarNumbers, stepTempoTarget, tempoTargetOf, withTempoTarget } from './teacher';

/** `bars` bars of four quarter notes at 120 BPM. */
const quarters = (bars: number): Chart => chartWith(Array.from({ length: bars * 4 }, (_, i) => ({ tick: i * 480, dur: 480, midi: [60, 62, 64, 65][i % 4]! })));
const piece = quarters(4);
const opened = (over: Partial<ReturnType<typeof startTempoProgress>> = {}): LearnProgress => ({ ...START_PROGRESS, tempo: { ...startTempoProgress(4, 70), ...over } });

describe('the teacher\'s target tempo per piece (ft_1_35 rule 12)', () => {
  it('ft_1_35.AC8 reads 100% until the teacher sets a lower one', () => {
    expect(tempoTargetOf(START_PROGRESS)).toBe(100);
    expect(tempoTargetOf(opened())).toBe(100);
    expect(tempoTargetOf(opened({ target: 85 }))).toBe(85);
  });

  it('ft_1_35.AC8 keeps the target in the Tempo progress, leaving the rest of it as it was', () => {
    const p = opened({ held: [70, 70, 0, 0], sore: [2] });
    const set = withTempoTarget(p, piece, 85);
    expect(set.tempo).toEqual({ ...p.tempo, target: 85 });
    expect(learnProgressSchema.parse(set)).toEqual(set);
  });

  it('ft_1_35.AC8 a target back at 100% is left out of the save, and a piece never opened needs no record for it', () => {
    expect(withTempoTarget(opened({ target: 85 }), piece, 100).tempo).not.toHaveProperty('target');
    expect(withTempoTarget(START_PROGRESS, piece, 100)).toBe(START_PROGRESS);
  });

  it('ft_1_35.AC8 opens the Tempo progress for a lower target on a piece not opened yet, starting at most at the target', () => {
    const set = withTempoTarget(START_PROGRESS, piece, 60);
    expect(set.tempo).toMatchObject({ target: 60, pass: 60, start: 60, held: [0, 0, 0, 0], state: 'pass' });
    expect(learnProgressSchema.parse(set)).toEqual(set);
  });

  it('ft_1_35.AC8 keeps a target in whole percents between the slowest tempo and 100%', () => {
    expect(tempoTargetOf(withTempoTarget(opened(), piece, 84.6))).toBe(85);
    expect(tempoTargetOf(withTempoTarget(opened(), piece, 140))).toBe(100);
    expect(tempoTargetOf(withTempoTarget(opened(), piece, 1))).toBe(MIN_TEMPO_PERCENT);
    expect(stepTempoTarget(100, 5)).toBe(100);
    expect(stepTempoTarget(97, -5)).toBe(92);
    expect(stepTempoTarget(MIN_TEMPO_PERCENT + 2, -5)).toBe(MIN_TEMPO_PERCENT);
  });
});

describe('the sore bars on the teacher\'s view (ft_1_35 rule 10)', () => {
  it('ft_1_35.AC8 ft_1_35.AC11 gives the bars with a Tempo mistake in the shared record as printed bar numbers, in order', () => {
    expect(soreBarNumbers(START_PROGRESS, piece)).toEqual([]);
    const spots = [{ bar: 3, tick: 5760, stage: 'tempo' as const, count: 1 }, { bar: 1, tick: 1920, stage: 'notes' as const, count: 2 }, { bar: 0, tick: 0, stage: 'tempo' as const, count: 1 }];
    expect(soreBarNumbers({ ...opened({ sore: [2] }), spots }, piece)).toEqual([1, 4]);
  });
});
