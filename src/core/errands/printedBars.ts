/** The bars of an ask, counted from 1 in the piece, pick-up included. */
export interface AskedBars {
  readonly from: number;
  readonly to: number;
}

/**
 * The bars of an ask by the numbers the staff prints (`printedBar`): `first` is what the piece's first bar is printed as, 0 for a
 * pick-up bar. Every ask shown to a person goes through here, so nobody is sent to the bar beside the one meant.
 */
export const printedSpan = ({ from, to }: AskedBars, first: 0 | 1 = 1): { from: number; to: number } => ({ from: from - 1 + first, to: to - 1 + first });
