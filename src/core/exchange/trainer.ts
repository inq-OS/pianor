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

/** The trainer's numbers. `AX-3 provisional:` first to two, a shorter exchange than a visitor's (d278); `minNotes`: an answer of fewer notes is asked only where the piece has no others (AX-1). */
export const TRAINER_RULES = { tokensToWin: 2, minNotes: 3 };

/** The exchange's rules in a trainer's: first to `TRAINER_RULES.tokensToWin`, from as few pairs as its turns need, always asked plainly. */
export const trainerRules = (rules: ExchangeRules = EXCHANGE_RULES): ExchangeRules => ({ ...rules, tokensToWin: TRAINER_RULES.tokensToWin, minPairs: 1, moves: 0 });

type Asked = AskedBars & { readonly id: string };

const wholePiece = (chart: Chart): BarSpan => ({ from: 0, to: chart.bars.length - 1 });

/** `within` cut every `bars` bars, a pick-up joined to the first (d120): each phrase asks for the one after it. */
export function neighbours(chart: Chart, piece: PieceId, bars: number, within: BarSpan = wholePiece(chart)): Asked[] {
  const pickup = within.from === 0 && pickupTicks(chart.bars, chart.meterMap, chart.ppq) > 0;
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
  const { hand, within = wholePiece(chart) } = asked, rules = trainerRules();
  const inside = ({ question, answer }: Asked) => question.bars.from >= within.from && answer.bars.to <= within.to;
  const pairs = new Map<string, Asked>(), thin = new Map<string, Asked>();
  const add = (more: readonly Asked[]) => { for (const p of more) if (answerable(chart, p, hand)) (turnCharts(chart, p, hand).answer.notes.length < TRAINER_RULES.minNotes ? thin : pairs).set(p.id, p); };
  add(pairsForPlay(chart, piece).filter(inside));
  for (const bars of [2, 1]) if (pairs.size < pairsNeeded(rules)) add(neighbours(chart, piece, bars, within));
  if (pairs.size < pairsNeeded(rules)) thin.forEach((p, id) => pairs.set(id, p));
  const ids = pickQuestions({ askable: [...pairs.values()], weekPiece: piece, rules, seed });
  return ids?.map((id) => ({ pair: id, turn: turnCharts(chart, pairs.get(id)!, hand) })) ?? null;
}

const asks = new WeakMap<Chart, Map<Hand | 'both', boolean>>();

/** Whether a trainer finds questions in the whole of `chart` for a student who plays it with `hand`; found once a chart. */
export function trainerAsks(chart: Chart, hand?: Hand): boolean {
  const known = asks.get(chart) ?? new Map<Hand | 'both', boolean>();
  asks.set(chart, known);
  const key = hand ?? 'both';
  if (!known.has(key)) known.set(key, trainerQuestions(chart, chart.id, '', { hand }) !== null);
  return known.get(key)!;
}
