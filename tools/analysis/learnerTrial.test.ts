import { describe, expect, it } from 'vitest';
import type { DrillTrial, LevelTrial, LevelTrialRow } from '../../src/core/autoplay';
import { compareTrials, renderComparison, renderTrial } from './learnerTrial';

const row = (held: number, truth: number): LevelTrialRow => ({ held, truth, farOver: 0.5, truthAfterAway: 2, rightBefore: 0.98, rightBack: 0.95, servedXp: 8, easyXp: 9, easyTruth: 1, curve: [] });
const level: LevelTrial = { ladder: 'values', rows: { fading: row(6, 3), 'two-store': row(5, 3), 'known-or-not': row(7, 7) }, neverAsked: [{ level: 4, items: ['rest:half'] }], tooHigh: 'split', easyPays: 'yes', holidayHurts: 'no' };
const way = { end: 0.9, later: 0.8 };
const drillRow = { questions: 900, drill: way, inTurn: way, crammed: { end: 0.6, later: 0.5 } };
const drill: DrillTrial = { rows: { fading: drillRow, 'two-store': drillRow, 'known-or-not': drillRow }, beatsInTurn: 'no', beatsCrammed: 'yes' };
const setup = { learners: 8, seed: 1, days: 40, away: 21, back: 14 };

describe('the report of the learners\' trials (ft_1_71)', () => {
  it('ft_1_71.AC4 shows each theory beside the others and what the three say together', () => {
    const text = renderTrial({ setup, levels: [level], drill });
    expect(text).toContain('| values | 6.0 / 3.0 (50%) | 5.0 / 3.0 (50%) | 7.0 / 7.0 (50%) | split |');
    expect(text).toContain('| values | 98% / 95% (3.0, 2.0) | 98% / 95% (3.0, 2.0) | 98% / 95% (7.0, 2.0) | no |');
    expect(text).toContain('| 80% / 80% / 50% | 80% / 80% / 50% | 80% / 80% / 50% | no | yes |');
    expect(text).toContain('- values level 4: rest:half');
  });

  it('ft_1_71.AC4 leaves out what was not tried', () => {
    const text = renderTrial({ setup: { ...setup, away: 0 }, levels: [{ ...level, neverAsked: [] }] });
    expect(text).not.toContain('days away: right');
    expect(text).not.toContain('The note drill');
    expect(text).toContain('Every level asks all it adds.');
  });
});

describe('a change held against main (ft_1_71)', () => {
  const report = (levels: LevelTrial[], later = 0.8) => ({ setup, levels, drill: { ...drill, rows: { fading: { ...drillRow, drill: { end: 0.9, later } }, 'two-store': { ...drillRow, drill: { end: 0.9, later } }, 'known-or-not': { ...drillRow, drill: { end: 0.9, later } } } } });
  const all = (of: LevelTrialRow): LevelTrial['rows'] => ({ fading: of, 'two-store': of, 'known-or-not': of });
  const before = { ...level, rows: all(row(6, 3)), tooHigh: 'yes' as const };

  it('ft_1_71.AC7 the same trial twice says nothing moved', () => {
    expect(compareTrials(report([before]), report([before]))).toEqual([]);
    expect(renderComparison(report([before]), report([before]), 'main')).toContain('Nothing moved for all three theories.');
  });

  it('ft_1_71.AC7 a move counts where all three theories share it, and is split where they do not', () => {
    const better = { ...before, rows: all(row(6, 5)), tooHigh: 'no' as const };
    expect(compareTrials(report([before]), report([better], 0.85)).map((c) => [c.where, c.what, c.moved])).toEqual([
      ['values', 'level read', 'up'], ['values', 'levels held above it', 'down'], ['note drill', 'notes right a month later', 'up'],
    ]);
    const text = renderComparison(report([before]), report([better]), 'main');
    expect(text).toContain('| values | level read | 3.0 to 5.0 | 3.0 to 5.0 | 3.0 to 5.0 | up |');
    expect(text).toContain('- values, held too high: yes to no');
    const one = { ...before, rows: { ...before.rows, fading: row(6, 5) } };
    expect(compareTrials(report([before]), report([one])).map((c) => c.moved)).toEqual(['split', 'split']);
  });

  it('ft_1_71.AC7 what drawing other phrases alone moves for all three theories is no change', () => {
    // the widest moves seen when nothing but the phrases changed
    const redrawn = { ...row(5.6, 3), servedXp: 7.5, easyXp: 7.5 * (9 / 8 - 0.15), rightBack: 0.926 };
    expect(compareTrials(report([before]), report([{ ...before, rows: all(redrawn) }]))).toEqual([]);
    expect(compareTrials(report([before]), report([{ ...before, rows: all(row(6.5, 3.5)) }]))).toEqual([]);
  });

  it('ft_1_71.AC7 a ladder main does not have is named', () => {
    expect(renderComparison(report([]), report([before]), 'main')).toContain('- values: new, nothing to compare with');
  });
});
