import { describe, expect, it } from 'vitest';
import progressionJson from '../../../content/curriculum/progression.json';
import { compilePiece } from '../piece/compile';
import { sweepLevels } from './levels';
import { shippedLadders } from '../../../tests/helpers/ladders';

const meta = JSON.stringify({ id: 't', title: 'T', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
const piece = (abc: string) => compilePiece({ abc: `X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\n${abc}|]\n`, meta }).chart!;

describe('the concept levels sweep (ft_1_57 rule 9, core_22 rule 14)', () => {
  const pieces = [{ id: 'a', chart: piece('C D E F|G F E D|C E D C|C4') }, { id: 'b', chart: piece('E D C D|E E E2|D D D2|C4') }];
  const ladders = shippedLadders('reading', 'intervals');

  it('ft_1_57.AC14 simulated students rise on the ladders by what they play: the clean grade rises, and no grade ends below the one under it', () => {
    const report = sweepLevels(pieces, ladders, { runs: 2, seed: 1, days: 6, perDay: 4, ranks: progressionJson.levels });
    expect(report.findings).toEqual([]);
    const clean = report.rows.at(-1)!;
    expect(clean.ladders['reading-c4']).toBeGreaterThan(0);
    expect(clean.rank).toBeGreaterThanOrEqual(report.rows[0]!.rank);
    expect(report.plays).toBe(5 * 2 * 6 * 4);
  });
});
