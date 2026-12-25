/**
 * The exchange about one piece (ft_1_21.AC14, d278): Kiur the trainer asks about any piece the student picks, and the teacher
 * about the first lesson's bars (ft_1_31). The visitors' rules, won and lost at fewer tokens; nothing is won or lost. Pure.
 */
import type { Chart } from '../chart';
import { pickupTicks } from '../chart/time';
import type { PieceId } from '../contracts';
import type { Hand } from '../learn/plan';
import { pairsForPlay, type BarSpan } from '../phrases';
import { EXCHANGE_RULES, type ExchangeRules } from './answer';
import { answerable, turnCharts, type AskedBars, type TurnCharts } from './exchangePlay';
import { pairsNeeded, pickQuestions } from './picker';

/** The trainer's numbers. `AX-3 provisional:` first to two, a shorter exchange than a visitor's (d278). */
export const TRAINER_RULES = { tokensToWin: 2 };

/** The exchange's rules in a trainer's: first to `TRAINER_RULES.tokensToWin`, from as few pairs as its turns need, always asked plainly. */
export const trainerRules = (rules: ExchangeRules = EXCHANGE_RULES): ExchangeRules => ({ ...rules, tokensToWin: TRAINER_RULES.tokensToWin, minPairs: 1, moves: 0 });

type Asked = AskedBars & { readonly id: string };

/** `within` cut every `bars` bars, a pick-up joined to the first (d120): each phrase asks for the one after it. */
function neighbours(piece: PieceId, within: BarSpan, bars: number, pickup: boolean): Asked[] {
  const phrases: BarSpan[] = [];
  for (let from = within.from, to = from + bars - (pickup ? 0 : 1); from <= within.to; from = to + 1, to += bars) phrases.push({ from, to: Math.min(to, within.to) });
  return phrases.slice(1).map((answer, i) => {
    const question = phrases[i]!;
    return { id: `${piece}@${question.from}-${question.to}+${answer.from}-${answer.to}`, piece, question: { bars: question }, answer: { bars: answer } };
  });
}

/**
 * What a trainer asks about `piece`, in the order asked, on the bars `within` (all of them when absent), of a student who
 * plays it with `hand`: its sure pairs; where they are too few its neighbouring phrases of two bars too, then of one bar.
 * Null for a piece too short, or too much the same, to ask about.
 */
export function trainerQuestions(chart: Chart, piece: PieceId, seed: string, asked: { readonly within?: BarSpan; readonly hand?: Hand | undefined } = {}): { readonly pair: string; readonly turn: TurnCharts }[] | null {
  const { hand, within = { from: 0, to: chart.bars.length - 1 } } = asked, rules = trainerRules();
  const pickup = within.from === 0 && pickupTicks(chart.bars, chart.meterMap, chart.ppq) > 0;
  const inside = ({ question, answer }: Asked) => question.bars.from >= within.from && answer.bars.to <= within.to;
  const pairs = new Map<string, Asked>();
  const add = (more: readonly Asked[]) => { for (const p of more) if (answerable(chart, p, hand)) pairs.set(p.id, p); };
  add(pairsForPlay(chart, piece).filter(inside));
  for (const bars of [2, 1]) if (pairs.size < pairsNeeded(rules)) add(neighbours(piece, within, bars, pickup));
  const ids = pickQuestions({ askable: [...pairs.values()], weekPiece: piece, rules, seed });
  return ids?.map((id) => ({ pair: id, turn: turnCharts(chart, pairs.get(id)!, hand) })) ?? null;
}
