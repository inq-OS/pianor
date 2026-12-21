// Covers ft_1_35.AC4, ft_1_35.AC5: simulated players of every grade through the Tempo layer on the bundled pieces (rule 20).
import { describe, expect, it } from 'vitest';
import { sliceChart } from '../chart';
import { compilePiece } from '../piece/compile';
import { autotrainJourney, type Journey } from './autotrain';
import { ABILITY_GRADES } from './grades';

const abcs = import.meta.glob<string>('../../../content/pieces/*/piece.abc', { eager: true, query: '?raw', import: 'default' });
const metas = import.meta.glob<string>('../../../content/pieces/*/piece.meta.json', { eager: true, query: '?raw', import: 'default' });
/**
 * Each bundled piece's first `BARS` bars, over `SESSIONS` days: two bars and one session keep the unit test to seconds; the
 * report of rule 20 is the same test with `AUTOTRAIN_BARS=16 AUTOTRAIN_SESSIONS=8` (minutes).
 */
const BARS = Number(process.env.AUTOTRAIN_BARS ?? 2);
const SESSIONS = Number(process.env.AUTOTRAIN_SESSIONS ?? 1);
const pieces = Object.entries(abcs).map(([path, abc]) => {
  const chart = compilePiece({ abc, meta: metas[path.replace('piece.abc', 'piece.meta.json')]! }).chart!;
  return { id: path.split('/').at(-2)!, chart: chart.bars.length > BARS ? sliceChart(chart, 0, BARS - 1) : chart };
});

describe('the Tempo layer driven by the auto-player (ft_1_35 rule 20)', () => {
  const journeys = ABILITY_GRADES.map((grade) => ({ grade: grade.grade, runs: pieces.map(({ id, chart }, n) => ({ id, j: autotrainJourney(chart, grade, { seed: 1000 * grade.grade + n, sessions: SESSIONS }) })) }));

  it('ft_1_35.AC5 every session ends, by a plateau or a win, for every grade and piece', () => {
    expect(journeys.flatMap(({ grade, runs }) => runs.filter((r) => r.j.endless > 0).map((r) => `grade ${grade} ${r.id}`))).toEqual([]);
  });

  it('ft_1_35.AC4 the tempo rises only after holdPasses counted passes in a row, and stays between the first start and the target', () => {
    expect(journeys.flatMap(({ grade, runs }) => runs.filter((r) => r.j.risesUncounted > 0 || r.j.end < r.j.start || r.j.end > 100).map((r) => `grade ${grade} ${r.id}`))).toEqual([]);
  });

  it('reports passes and minutes to win per grade', () => {
    const median = (xs: number[]) => (xs.length === 0 ? NaN : [...xs].sort((a, b) => a - b)[xs.length >> 1]!);
    const rows = journeys.map(({ grade, runs }) => {
      const won = runs.map((r) => r.j).filter((j: Journey) => j.won);
      return { grade, won: `${won.length}/${runs.length}`, passes: median(won.map((j) => j.passes)), minutes: Math.round(median(won.map((j) => j.minutes)) * 10) / 10, sessions: median(won.map((j) => j.wonIn!)), start: median(runs.map((r) => r.j.start)) };
    });
    if (process.env.AUTOTRAIN_BARS) console.table(rows);
    // the clean player wins every piece, never in one pass (AX-1)
    expect(rows.find((r) => r.grade === 5)!.won).toBe(`${pieces.length}/${pieces.length}`);
    expect(journeys.find((g) => g.grade === 5)!.runs.filter((r) => r.j.passes < 2).map((r) => r.id)).toEqual([]);
  });
});
