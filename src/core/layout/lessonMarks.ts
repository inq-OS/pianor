/**
 * Where a lesson's step marks go (ft_1_39): a bracket and its label above the staff, unless the label would touch the
 * label before it above the staff; that mark goes under the staff, so no two labels or brackets cross. Pure: the
 * scene measures the labels and draws each mark on its side. Layout cells.
 */

/** Room kept between two labels on the same side. */
export const MARK_LABEL_GAP = 6;

export interface MarkSpan {
  /** The bracket's ends, left to right. */
  from: number;
  to: number;
  /** The label's width; it is centred over the bracket. */
  width: number;
  /** The line of music it stands on, the first when left out: only marks of one line can touch. */
  line?: number;
  /** Under the staff whatever its room, where a scale's name has the place over it. */
  under?: boolean;
}

export type MarkSide = 'above' | 'below';

/** The label's left edge: centred on its bracket. */
export const markLabelX = (mark: MarkSpan): number => Math.round((mark.from + mark.to) / 2 - mark.width / 2);

/** Each mark's side, in order: above unless its label (with `brackets`, its bracket too) would touch the last one above. */
export function markSides(marks: readonly MarkSpan[], brackets = false): MarkSide[] {
  let lastRight = Number.NEGATIVE_INFINITY, line = 0;
  return marks.map((mark) => {
    if ((mark.line ?? 0) !== line) {
      line = mark.line ?? 0;
      lastRight = Number.NEGATIVE_INFINITY;
    }
    if (mark.under) return 'below';
    const labelX = markLabelX(mark), x = brackets ? Math.min(labelX, mark.from) : labelX;
    if (x < lastRight + MARK_LABEL_GAP) return 'below';
    lastRight = Math.max(labelX + mark.width, brackets ? mark.to : Number.NEGATIVE_INFINITY);
    return 'above';
  });
}

interface PlacedNote { readonly index: number; readonly system: number }
/** The stretches of one mark over the notes `from` to `to`, one on each line of music it runs over, by its first and last note there; `named`, the one its name stands on (on each page the one over the most notes; `pageOf` a line of music). */
export function markPieces<N extends PlacedNote>(notes: readonly N[], from: number, to: number, pageOf: (system: number) => number = () => 0): { a: N; b: N; named: boolean }[] {
  const start = notes.find((n) => n.index === from), end = notes.find((n) => n.index === to);
  if (!start || !end) return [];
  if (start.system === end.system) return [{ a: start, b: end, named: true }];
  const over = notes.filter((n) => n.index >= from && n.index <= to), lines = [...new Set(over.map((n) => n.system))].sort((x, y) => x - y).map((system) => over.filter((n) => n.system === system).sort((x, y) => x.index - y.index));
  const page = (line: readonly N[]) => pageOf(line[0]!.system), longest = (on: number) => lines.filter((line) => page(line) === on).reduce((best, line) => (line.length > best.length ? line : best));
  return lines.map((line) => ({ a: line[0]!, b: line.at(-1)!, named: line === longest(page(line)) }));
}
