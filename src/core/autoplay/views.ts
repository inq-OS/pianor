import { sliceChart, type Chart } from '../chart';
import { handChart, handsOf, LEARN_HANDS, learnPlan, oneHand } from '../learn/plan';
import { pickupTicks } from '../chart/time';
import { answerable, turnCharts } from '../exchange/exchangePlay';
import { DEFAULT_TUG_RULES, tugPart, tugPhrases } from '../exchange/tug';
import { turnChartBars } from '../exchange/tugPlay';
import { pairsForPlay } from '../phrases';
import type { SweepFinding } from './sweep';

/**
 * Every chart the game asks a student to play from one piece (ft_1_57 rule 9, `--check`): the whole piece as practice
 * plays it, each hand alone as one-hand practice plays it (`oneHand`), and every step of learning it bar by bar in every
 * hands mode (`learnPlan`, the chart `LearnSession` plays: `handChart` of `sliceChart`), each answer the exchange asks of it
 * (`turnCharts` of every sure pair, with both hands and with each hand alone, as a piece last learned with one hand is
 * answered, where that hand has something to play), and every phrase the student plays in its tug (`tugPhrases`, both passes, levels 1 and 2), each once. A piece
 * that imports and draws but cannot be played through shows in one of them. A step the slicer refuses is a finding of its own.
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
  const pickup = pickupTicks(chart.bars, chart.meterMap, chart.ppq) > 0;
  const full = chart.bars.length - (pickup ? 1 : 0);
  if (full >= 1) {
    // level 1 plays the first half, so its last phrase can be one bar short of level 2's
    for (const phrase of [1, 2].flatMap((level) => tugPhrases(tugPart(full, level as 1 | 2), pickup, DEFAULT_TUG_RULES.phraseBars))) {
      const { first, last } = turnChartBars(phrase, pickup);
      add(`${id} tug bars ${first + 1}-${last + 1}`, () => sliceChart(chart, first, last), 'the tug\'s phrase', first + 1);
    }
  }
  return { charts, refused };
}
