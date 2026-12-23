// Covers ft_1_35.AC8: the teacher's target per piece and the sore bars on the teacher's view (rules 10, 12, 18).
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import type { Chart } from '../chart';
import { learnProgressSchema, START_PROGRESS, type LearnProgress } from '../learn/progress';
import type { BarPlay } from '../progression/practiceLog';
import { MIN_TEMPO_PERCENT } from './director';
import { startTempoProgress } from './progress';
import { missedMost, stepTempoTarget, tempoTargetOf, withTempoTarget } from './teacher';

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

describe('the bars missed most on the teacher\'s view (ft_1_26)', () => {
  const play = (bar: number, firstTry: number): BarPlay => ({ at: '1999-03-01T10:00:00.000Z', pieceId: piece.id, bar, mode: 'wait', tempoPercent: 100, notes: 4, firstTry, timing: null, section: null, misses: [] });

  it('ft_1_26.AC11 names the bars the practice log finds hottest, with no Tempo run yet, and the sore bars beside them', () => {
    const log = [play(0, 4), play(2, 1), play(3, 4)];
    expect(missedMost(START_PROGRESS, log, 4)).toEqual([{ first: 2, last: 2 }]);
    const sore = (bar: number) => ({ ...START_PROGRESS, spots: [{ bar, tick: 0, stage: 'tempo' as const, count: 1 }] });
    expect(missedMost(sore(0), log, 4)).toEqual([{ first: 0, last: 0 }, { first: 2, last: 2 }]);
    expect(missedMost(sore(1), log, 4)).toEqual([{ first: 1, last: 2 }]);
    expect(missedMost(START_PROGRESS, [], 4)).toEqual([]);
    // a bar played well since is no longer named
    expect(missedMost(START_PROGRESS, [play(2, 3), play(2, 4), play(2, 4), play(2, 4)], 4)).toEqual([]);
  });
});

describe('the sore bars on the teacher\'s view (ft_1_35 rule 10)', () => {
  it('ft_1_35.AC8 ft_1_35.AC11 gives the bars with a Tempo mistake in the shared record in order', () => {
    expect(missedMost(START_PROGRESS, [], 4)).toEqual([]);
    const spots = [{ bar: 3, tick: 5760, stage: 'tempo' as const, count: 1 }, { bar: 1, tick: 1920, stage: 'notes' as const, count: 2 }, { bar: 0, tick: 0, stage: 'tempo' as const, count: 1 }];
    expect(missedMost({ ...opened({ sore: [2] }), spots }, [], 4)).toEqual([{ first: 0, last: 0 }, { first: 3, last: 3 }]);
  });
});
