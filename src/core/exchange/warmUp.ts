/**
 * The warm-up before a concept character's first question of the day (ft_1_52 rule 4): the character plays a pair of the
 * student's book as written, then the same bars with its concept's change (core_19), and the student echoes the half the
 * change is in. It gives no token and takes none. Pure; the exchange's view plays and draws it.
 */
import type { Chart } from '../chart';
import type { DayString } from '../contracts';
import { profileOf } from '../difficulty/index.ts';
import type { Hand } from '../learn/plan';
import type { BarSpan, Pair } from '../phrases/index.ts';
import { Random } from '../random';
import { warmUpFor, type PlayedKind, type GateContent } from '../variation/index.ts';
import { spanCharts, type TurnCharts } from './exchangePlay';

/** A pair of the student's book with its piece's chart, and the hand the piece was learned with when it was one. */
export interface WarmUpBook {
  readonly pair: Pair;
  readonly chart: Chart;
  readonly hand?: Hand;
}

export interface ExchangeWarmUp {
  /** The pair as written; its `question` is the whole pair, played by the character. */
  readonly plain: TurnCharts;
  /** The same bars changed; its `answer` is the half the student echoes. */
  readonly changed: TurnCharts;
  /** The changed notes in the changed staff's chart. */
  readonly moved: readonly number[];
}

/**
 * The day's warm-up of the change `kind`, or null when no pair of the book can take it (the exchange then starts at once).
 * The pairs are tried in an order the seed draws. With `levels`, a changed pair may ask of no ladder more than the pair as
 * written or the student's level there, and one level more on the concept's own `ladders`.
 */
export function warmUpAsked(input: {
  readonly kind: PlayedKind;
  readonly book: readonly WarmUpBook[];
  readonly seed: string;
  readonly levels?: { readonly ladders: readonly string[]; readonly of: Readonly<Record<string, number>>; readonly content: GateContent };
}): ExchangeWarmUp | null {
  for (const { pair, chart, hand } of new Random(`concept-warm-up#${input.seed}`).shuffle(input.book)) {
    const span = { from: pair.question.bars.from, to: pair.answer.bars.to };
    const options = input.levels ? { content: input.levels.content, limits: { demand: demandLimit(chart, span, input.levels) } } : {};
    const made = warmUpFor(input.kind, [{ pair, chart }], input.seed, options);
    // a change in the hand the student does not play would be heard, never echoed
    if (!made || (hand !== undefined && made.derivation.hand !== hand)) continue;
    const inAnswer = made.derivation.moved.some((m) => m.tick >= chart.bars[pair.answer.bars.from]!.startTick);
    const echo = inAnswer ? pair.answer.bars : pair.question.bars;
    const piece = `made-warm-up-${pair.piece}`;
    const plain = spanCharts(chart, { piece, span, heard: span, played: echo }, hand);
    const changed = spanCharts(made.changed.chart, { piece, span, heard: span, played: echo }, hand);
    const start = chart.bars[span.from]!.startTick;
    const moved = changed.staff.notes.flatMap((n, i) => (made.derivation.moved.some((m) => m.track === n.track && (m.toTick ?? m.tick) - start === n.tick && m.to === n.midi) ? [i] : []));
    return { plain, changed, moved };
  }
  return null;
}

function demandLimit(chart: Chart, span: BarSpan, levels: { readonly ladders: readonly string[]; readonly of: Readonly<Record<string, number>>; readonly content: GateContent }): Record<string, number> {
  const { demand } = profileOf(chart, levels.content.ladders, [{ first: span.from, last: span.to }]);
  return Object.fromEntries(levels.content.ladders.map(({ id }) => [id, Math.max(demand[id] ?? 0, Math.floor(levels.of[id] ?? 0) + (levels.ladders.includes(id) ? 1 : 0))]));
}

/** Whether the warm-up is still to come today: no exchange with the visitor got an answer yet. One left before that brings it again. */
export function warmUpDue(input: {
  readonly exchanges: readonly { readonly at: string; readonly visitor: string; readonly turns: readonly unknown[] }[];
  readonly visitor: string;
  readonly today: DayString;
  readonly dayOf: (iso: string) => DayString;
}): boolean {
  return !input.exchanges.some((e) => e.visitor === input.visitor && e.turns.length > 0 && input.dayOf(e.at) === input.today);
}
