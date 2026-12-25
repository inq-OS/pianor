/** `TurnPlan` (ft_1_31, ft_1_27; contract A.10): whose turn it is, on which bars, judged or not. Only the types are here. */
import type { Hand, PieceId } from '../contracts';

export type ExchangeKind = 'teach' | 'checkup';

export interface TurnPlan {
  readonly kind: ExchangeKind;
  readonly piece: PieceId;
  readonly level: 1 | 2 | 3;
  readonly turns: readonly Turn[];
}
export interface Turn {
  readonly who: 'character' | 'student';
  /** Bar numbers as the chart counts them (a pick-up is bar 0, d120). */
  readonly bars: { readonly from: number; readonly to: number };
  /** A character's turn is never judged. */
  readonly judged: boolean;
  readonly mode: 'wait' | 'tempo';
  readonly hands: Hand | 'both';
  /** Whether the staff is shown in this turn. */
  readonly staff: boolean;
}
