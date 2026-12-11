import { sliceChart, type Chart } from '../chart';
import { handChart, handsOf, LEARN_HANDS, learnPlan, oneHand } from '../learn/plan';
import type { SweepFinding } from './sweep';

/**
 * Every chart the game asks a student to play from one piece (ft_1_57 rule 9, `--check`): the whole piece as practice
 * plays it, each hand alone as one-hand practice plays it (`oneHand`), and every step of learning it bar by bar in every
 * hands mode (`learnPlan`, the chart `LearnSession` plays: `handChart` of `sliceChart`), each once. A piece that imports and
 * draws but cannot be played through shows in one of them. A step the slicer refuses is a finding of its own.
 */
export function playedCharts(id: string, chart: Chart): { charts: { id: string; chart: Chart }[]; refused: SweepFinding[] } {
  const charts: { id: string; chart: Chart }[] = [{ id, chart }];
  const refused: SweepFinding[] = [];
  if (handsOf(chart).length === 2) for (const hand of ['RH', 'LH'] as const) charts.push({ id: `${id} ${hand} alone`, chart: oneHand(chart, hand).chart });
  const seen = new Set<string>();
  for (const hands of LEARN_HANDS) {
    for (const step of learnPlan(chart, 1, hands)) {
      const name = `${id} learn bars ${step.firstBar + 1}-${step.lastBar + 1}${step.hand ? ` ${step.hand}` : ''}`;
      if (seen.has(name)) continue;
      seen.add(name);
      try {
        charts.push({ id: name, chart: handChart(sliceChart(chart, step.firstBar, step.lastBar), step.hand) });
      } catch (error) {
        refused.push({ piece: name, mode: 'wait', kind: 'crash', step: -1, bar: step.firstBar + 1, grades: [], detail: `the learning step would not slice: ${error instanceof Error ? error.message : String(error)}` });
      }
    }
  }
  return { charts, refused };
}
