import { describe, expect, it } from 'vitest';
import type { DrillTrial, LevelTrial, LevelTrialRow } from '../../src/core/autoplay';
import { renderTrial } from './learnerTrial';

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
