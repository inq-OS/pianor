/**
 * A character's whole song by question and answer, the last level of its song (ft_1_36.AC19, ft_1_32 rule 2): the song goes
 * through phrase by phrase, the character begins and the student answers with the next phrase; then once more with the parts
 * swapped, so the student plays every phrase but the opening one, which only the character begins. It is played to its end,
 * whoever is ahead. Pure.
 */
import type { Chart } from '../chart';
import { buildSteps } from '../judge';
import type { Hand } from '../learn/plan';
import { EXCHANGE_RULES, type ExchangeRules } from './answer';
import { turnCharts, type TurnCharts } from './exchangePlay';
import { neighbours } from './trainer';

/** `AX-3 provisional:` bars in a phrase. */
export const SONG_ROUND_RULES = { phraseBars: 2 };

/** The turns in the order played; `hand`: the student plays the song with that hand alone. None for a song of one phrase. */
export function songQuestions(chart: Chart, hand?: Hand): { readonly pair: string; readonly turn: TurnCharts }[] {
  const pairs = neighbours(chart, chart.id, SONG_ROUND_RULES.phraseBars);
  const inOrder = [...pairs.filter((_, i) => i % 2 === 0), ...pairs.filter((_, i) => i % 2 === 1)];
  // a phrase that only repeats the one before it stays: it is the song's own; one with nothing to play cannot be answered
  return inOrder.map((pair) => ({ pair: pair.id, turn: turnCharts(chart, pair, hand) })).filter(({ turn }) => buildSteps(turn.answer).length > 0);
}

/** The exchange's rules for a whole song of `turns` turns: asked plainly, to the last one. */
export const songRules = (turns: number, rules: ExchangeRules = EXCHANGE_RULES): ExchangeRules => ({ ...rules, tokensToWin: turns, minPairs: 1, moves: 0, toEnd: true });
