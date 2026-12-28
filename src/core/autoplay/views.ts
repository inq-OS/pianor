import { sliceChart, type Chart } from '../chart';
import { handChart, handsOf, LEARN_HANDS, learnPlan, oneHand } from '../learn/plan';
import { answerable, turnCharts } from '../exchange/exchangePlay';
import { neighbours } from '../exchange/trainer';
import { pairsForPlay } from '../phrases';
import type { SweepFinding } from './sweep';

/**
 * Every chart the game asks a student to play from one piece (ft_1_57 rule 9, `--check`): the whole piece as practice
 * plays it, each hand alone as one-hand practice plays it (`oneHand`), and every step of learning it bar by bar in every
 * hands mode (`learnPlan`, the chart `LearnSession` plays: `handChart` of `sliceChart`), each answer the exchange asks of it
 * (`turnCharts` of every sure pair, with both hands and with each hand alone, as a piece last learned with one hand is
 * answered, where that hand has something to play), and every short phrase a trainer may ask (`neighbours`), each once. A piece that imports and draws but cannot be played through shows in one of them. A step the slicer refuses is a finding of its own.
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
  const add = (name: string, make: () => Chart, what: string, bar: number) => {
    if (seen.has(name)) return;
    seen.add(name);
    try {
      charts.push({ id: name, chart: make() });
    } catch (error) {
      refused.push({ piece: name, mode: 'wait', kind: 'crash', step: -1, bar, grades: [], detail: `${what} would not slice: ${error instanceof Error ? error.message : String(error)}` });
    }
  };
  const hands = handsOf(chart).length === 2 ? [undefined, 'RH', 'LH'] as const : [undefined];
  for (const pair of pairsForPlay(chart, id)) {
    // the exchange never asks an answer that leaves the hand nothing to play (`answerable`)
    for (const hand of hands.filter((h) => answerable(chart, pair, h))) {
      add(`${id} exchange bars ${pair.answer.bars.from + 1}-${pair.answer.bars.to + 1}${hand ? ` ${hand}` : ''}`, () => turnCharts(chart, pair, hand).answer, 'the exchange\'s answer', pair.answer.bars.from + 1);
    }
  }
  // the short phrases a trainer asks of a piece with few sure pairs, each the answer to the one before
  for (const bars of [2, 1]) {
    for (const pair of neighbours(chart, id, bars).filter((p) => answerable(chart, p))) {
      const { from, to } = pair.answer.bars;
      add(`${id} exchange bars ${from + 1}-${to + 1}`, () => turnCharts(chart, pair).answer, 'the trainer\'s answer', from + 1);
    }
  }
  return { charts, refused };
}
