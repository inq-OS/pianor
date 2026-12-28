/**
 * Where a paste goes and what it writes over (ft_1_02g.AC5). A paste over picked bars never moves a bar line: it writes over
 * the hands picked, again and again until a longer pick is full. Only whole bars pasted with nothing picked, or right after
 * the bars they were copied from, go in between and move the later bars on. Pure.
 */
import { notesIn, oneHandOf, pasteTimes, type BarSelection, type BarShift, type Clip } from './bars';
import { pasteHand } from './handBars';
import { handsOf, type EditorHand, type EditorPiece, type Refusal } from './model';

export interface PastePlan {
  /** The piece with the paste, or null when it is refused. */
  piece: EditorPiece | null;
  /** The bars it writes, which are picked afterwards; null when it is refused. */
  bars: BarSelection | null;
  /** Every bar all its copies take, for the preview. */
  span: BarSelection | null;
  /** Notes of the piece it writes over. */
  over: number;
  /** What became of the bars' places, when they moved. */
  shift: BarShift | null;
  refused: Refusal | null;
}

const refusal = (refused: Refusal): PastePlan => ({ piece: null, bars: null, span: null, over: 0, shift: null, refused });

/**
 * `sel` is what is picked, `fresh` that it is still the bars just copied or pasted, `anchor` the last place clicked. A clip of
 * one hand goes to the hand picked, or else the one clicked, or else its own.
 */
export function planPaste(piece: EditorPiece, sel: BarSelection | null, fresh: boolean, anchor: { bar: number; hand: EditorHand } | null, clip: Clip, times = 1): PastePlan {
  const picked = sel && oneHandOf(piece, sel);
  const oneHand = clip.hand ? (picked ?? anchor?.hand ?? clip.hand) : picked;
  if (!oneHand && (!sel || fresh)) {
    const made = pasteTimes(piece, sel, fresh, anchor?.bar ?? null, clip, times);
    return { piece: made.piece, bars: made.last, span: made.span, over: 0, shift: made.shift, refused: made.refused };
  }
  const from = sel ? (fresh ? sel.to + 1 : sel.from) : (anchor?.bar ?? piece.bars);
  const count = Math.max(clip.bars * times, sel && !fresh ? sel.to - sel.from + 1 : 0);
  const bars: BarSelection = { from, to: from + count - 1, ...(oneHand ? { hands: [oneHand] } : {}) };
  let next = piece;
  for (const hand of oneHand ? [oneHand] : handsOf(piece)) {
    const made = pasteHand(next, from, clip, hand, count);
    if (!made.ok) return refusal(made.reason);
    next = made.piece;
  }
  return { piece: next, bars, span: bars, over: notesIn(piece, bars).length, shift: null, refused: null };
}
