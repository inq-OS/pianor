import { numberIn, type BarNumbering } from '../chart/shortBars';

/** The bars of an ask, counted from 1 in the piece, pick-up included. */
export interface AskedBars {
  readonly from: number;
  readonly to: number;
}

/**
 * The bars of an ask by the numbers the staff prints (`printedBar`): `numbering` is what the piece's first bar is printed as, 0 for a
 * pick-up bar, or every bar's number. Every ask shown to a person goes through here, so nobody is sent to the bar beside the one meant.
 */
export const printedSpan = ({ from, to }: AskedBars, numbering: BarNumbering = 1): { from: number; to: number } => ({ from: numberIn(numbering, from - 1), to: numberIn(numbering, to - 1) });
