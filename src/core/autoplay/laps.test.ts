import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import { sectionsOf } from './sweep';
import { LAPS_START_PERCENT, sweepLaps } from './laps';

const abc = 'X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\nC D E F|G A B c|c2 G2|C4|]\n';
const meta = JSON.stringify({ id: 't', title: 'T', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });

describe('the looped section sweep (ft_1_57 rule 9, core_03.AC5)', () => {
  const { chart } = compilePiece({ abc, meta });
  const sections = sectionsOf([{ id: 't', chart: chart! }]).pieces;

  it('ft_1_57.AC10 every grade loops every section lap after lap; the clean grade climbs the ramp to the written tempo, the rest below it', () => {
    const report = sweepLaps(sections, { runs: 3, seed: 1, laps: 6 });
    expect(report.findings).toEqual([]);
    for (const mode of ['wait', 'tempo'] as const) {
      const rows = report.rows.filter((r) => r.mode === mode);
      expect(rows.at(-1)).toMatchObject({ grade: 5, clean: 1, percent: 100 });
      expect(rows[0]!.percent).toBeGreaterThanOrEqual(LAPS_START_PERCENT);
      expect(rows[0]!.percent).toBeLessThan(100);
    }
  });

  it('ft_1_57.AC10 a ramp too short to reach the target is no finding for the clean grade', () => {
    expect(sweepLaps(sections, { runs: 1, seed: 1, laps: 2 }).findings.filter((f) => f.grades.includes(5))).toEqual([]);
  });

  it('ft_1_57.AC10 a worker given no section finds nothing, so a check of fewer pieces than workers stays clean', () => {
    expect(sweepLaps([], { runs: 1, seed: 1, laps: 6 }).findings).toEqual([]);
  });
});
