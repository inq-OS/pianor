/** The bracket of a song's part over its first bar (ft_1_36 rule 7). Pure: the staff view draws the lines. */
import type { BarLayout } from './staffTypes';

/** The hooks reach this far down from the words' middle, and the line starts this far after the words, in staff spaces. */
const HOOK = 0.75;
const GAP = 0.4;

export interface BracketLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * A hook at the bar line on the left of the words, and from their end a line level with their middle to the end of the bar,
 * where it hooks down again. Words that fill the bar keep the left hook alone, so no line runs through the next part's.
 */
export function partBracket(bar: Pick<BarLayout, 'x' | 'width'>, words: { y: number; end: number }, staffSpace: number): BracketLine[] {
  const { y } = words;
  const down = y + HOOK * staffSpace;
  const left = { x1: bar.x, y1: y - HOOK * staffSpace, x2: bar.x, y2: down };
  const from = words.end + GAP * staffSpace;
  const right = bar.x + bar.width - 0.2 * staffSpace;
  return from >= right ? [left] : [left, { x1: from, y1: y, x2: right, y2: y }, { x1: right, y1: y, x2: right, y2: down }];
}
