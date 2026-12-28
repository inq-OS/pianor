/**
 * Repeats in the editor (core_09.AC20): a repeat from one bar to another, with or without first and second endings.
 * Repeats are kept as written pairs of bars that never overlap, so the ABC and the chart are always valid. Pure.
 */
import type { Chart } from '../chart/schema.ts';
import type { EditorPiece } from './model.ts';

type BarSpan = { startBar: number; endBar: number };
/** With `endings` (core_09.AC117) as the chart has them: the first is the last bars of the repeat, the second the bars right after it. */
export type EditorRepeat = BarSpan & { endings?: { first: BarSpan; second: BarSpan } | undefined };

/** The last bar a repeat takes: that of its second ending, when it has one. */
export const lastBarOf = (r: EditorRepeat): number => r.endings?.second.endBar ?? r.endBar;

/** The repeat with the last `first` of its bars as the first ending and the `second` bars after it as the second; without endings where one is empty. */
function withEndings({ startBar, endBar }: BarSpan, first: number, second: number): EditorRepeat {
  if (first < 1 || second < 1) return { startBar, endBar };
  return { startBar, endBar, endings: { first: { startBar: endBar - first + 1, endBar }, second: { startBar: endBar + 1, endBar: endBar + second } } };
}

/** Whether the endings stand where the chart has them: the last bars of the repeat, and the bars right after it. */
const endingsHold = ({ startBar, endBar, endings: e }: EditorRepeat): boolean =>
  !!e && e.first.startBar >= startBar && e.first.endBar === endBar && e.first.startBar <= endBar && e.second.startBar === endBar + 1 && e.second.endBar > endBar;

/** The piece's repeats inside its bars, in order; a second ending past the last bar ends there, and endings that do not fit their repeat (a changed file) are left out. */
export function repeatsOf(piece: Pick<EditorPiece, 'repeats' | 'bars'>): EditorRepeat[] {
  return (piece.repeats ?? [])
    .filter((r) => r.endBar < piece.bars)
    .map((r) => (!r.endings || (endingsHold(r) && lastBarOf(r) < piece.bars) ? r
      : withEndings(r, endingsHold(r) ? r.endBar - r.endings.first.startBar + 1 : 0, piece.bars - 1 - r.endBar)))
    .sort((a, b) => a.startBar - b.startBar);
}

const withRepeats = (piece: EditorPiece, repeats: EditorRepeat[]): EditorPiece => {
  const rest = { ...piece };
  delete rest.repeats;
  return repeats.length > 0 ? { ...rest, repeats: [...repeats].sort((a, b) => a.startBar - b.startBar) } : rest;
};

/**
 * The repeat item: one repeat from bar `a` to bar `b` (either order, both bars inside it). Repeats it
 * would overlap give way to it, so repeats still never overlap; the same repeat again takes it away. Pure.
 */
export function repeatAround(piece: EditorPiece, a: number, b: number): EditorPiece {
  const startBar = Math.max(0, Math.min(a, b));
  const endBar = Math.min(piece.bars - 1, Math.max(a, b));
  const repeats = repeatsOf(piece);
  if (repeats.some((r) => r.startBar === startBar && r.endBar === endBar)) return withRepeats(piece, repeats.filter((r) => r.startBar !== startBar));
  return withRepeats(piece, [...repeats.filter((r) => lastBarOf(r) < startBar || r.startBar > endBar), { startBar, endBar }]);
}

/** The repeat bar `bar` lies in, its second ending too, or null. */
export function repeatAt(piece: Pick<EditorPiece, 'repeats' | 'bars'>, bar: number): EditorRepeat | null {
  return repeatsOf(piece).find((r) => r.startBar <= bar && bar <= lastBarOf(r)) ?? null;
}

/** What the endings' item does at a bar: the piece it makes, the repeat with its endings as they are shown, and whether they go. */
export interface EndingsEdit {
  piece: EditorPiece;
  repeat: EditorRepeat & { endings: { first: BarSpan; second: BarSpan } };
  removes: boolean;
}

/**
 * First and second endings in the repeat bar `from` lies in (core_09.AC117). The first runs from `from` to the repeat's end; the
 * second takes as many bars after it, or those up to `to` when bars past the repeat's end are picked, and stops before the next
 * repeat. In a bar of an ending it takes both away; so do picked bars that are just the first ending or both. Null where none
 * can go: outside a repeat, on its first bar (nothing would be left to repeat), with no bar after it. The second may
 * reach past the piece's last bar: the piece grows for it, as for a note.
 */
export function endingsAt(piece: EditorPiece, from: number, maxBars: number, to?: number): EndingsEdit | null {
  const repeats = repeatsOf(piece), r = repeatAt(piece, from);
  if (!r) return null;
  const put = (next: EditorRepeat) => withRepeats(piece, repeats.map((o) => (o === r || o.startBar === r.startBar ? next : o)));
  if (r.endings) {
    const { first, second } = r.endings;
    const both = to === undefined ? from >= first.startBar : from === first.startBar && (to === first.endBar || to === second.endBar);
    if (both) return { piece: put({ startBar: r.startBar, endBar: r.endBar }), repeat: { ...r, endings: r.endings }, removes: true };
  }
  if (from <= r.startBar || from > r.endBar || (to !== undefined && to < r.endBar)) return null;
  const next = repeats.find((o) => o.startBar > r.startBar), count = r.endBar - from + 1;
  const wanted = to !== undefined && to > r.endBar ? to - r.endBar : count;
  const made = withEndings(r, count, Math.min(wanted, (next?.startBar ?? maxBars) - 1 - r.endBar));
  return made.endings ? { piece: put(made), repeat: { ...made, endings: made.endings }, removes: false } : null;
}

/** The repeats once `count` bars were put in before bar `at`: one round them gets longer, and so does the ending they stand in. */
export function repeatsWithBars(repeats: readonly EditorRepeat[], at: number, count: number): EditorRepeat[] {
  const shift = (bar: number) => (bar >= at ? bar + count : bar);
  return repeats.map((r) => {
    const span = { startBar: shift(r.startBar), endBar: shift(r.endBar) };
    // bars right before the second ending's first bar are in the second ending: nothing stands between the two
    return r.endings ? withEndings(span, span.endBar - shift(r.endings.first.startBar) + 1, shift(r.endings.second.endBar) - span.endBar) : span;
  });
}

/** The repeats once bars `from` to `to` are taken out: one that starts or ends in them goes; an ending keeps the bars it has left, and with none the endings go. */
export function repeatsWithoutBars(repeats: readonly EditorRepeat[], from: number, to: number): EditorRepeat[] {
  const out = (bar: number) => bar >= from && bar <= to, shift = (bar: number) => (bar > to ? bar - (to - from + 1) : bar);
  const left = (span: BarSpan) => span.endBar - span.startBar + 1 - Math.max(0, Math.min(span.endBar, to) - Math.max(span.startBar, from) + 1);
  return repeats.filter((r) => !out(r.startBar) && !out(r.endBar)).map((r) => {
    const span = { startBar: shift(r.startBar), endBar: shift(r.endBar) };
    return r.endings ? withEndings(span, left(r.endings.first), left(r.endings.second)) : span;
  });
}

/** The repeats in another time: `barOf` gives the new bar of an old bar's start or end. One that no longer stands clear of the one before it goes. */
export function repeatsRebarred(repeats: readonly EditorRepeat[], barOf: (bar: number, side: 'start' | 'end') => number, bars: number): EditorRepeat[] {
  return repeats
    .map((r) => {
      const span = { startBar: barOf(r.startBar, 'start'), endBar: barOf(r.endBar, 'end') };
      return r.endings ? withEndings(span, span.endBar - barOf(r.endings.first.startBar, 'start') + 1, barOf(r.endings.second.endBar, 'end') - span.endBar) : span;
    })
    .filter((r, i, all) => r.endBar < bars && r.startBar <= r.endBar && (i === 0 || r.startBar > lastBarOf(all[i - 1]!)));
}

/** Takes away the repeat bar `bar` lies in (the bubble's "remove repeat"); a bar in none leaves the piece as it is. */
export function removeRepeatAt(piece: EditorPiece, bar: number): EditorPiece {
  const at = repeatAt(piece, bar);
  return at ? withRepeats(piece, repeatsOf(piece).filter((r) => r.startBar !== at.startBar)) : piece;
}

/**
 * The ABC bar line before bar `b` (0 to `bars`): `|`, `|:`, `:|`, `::`, or the end `|]` / `:|]`; with endings (core_09.AC45)
 * also `|1`, `:|2`, and `||` where a second ending is over.
 */
export function abcBarLine(repeats: NonNullable<Chart['repeats']>, b: number, bars: number): string {
  const ends = repeats.some((r) => r.endBar === b - 1);
  const starts = b < bars && repeats.some((r) => r.startBar === b);
  if (b === bars) return ends ? ':|]' : '|]';
  const first = repeats.some((r) => r.endings?.first.startBar === b) ? '1' : '';
  if (b === 0) return starts || first ? `|:${first}` : '';
  if (repeats.some((r) => r.endings?.second.startBar === b)) return ':|2';
  const over = repeats.some((r) => r.endings?.second.endBar === b - 1);
  return `${ends && starts ? '::' : ends ? ':|' : starts ? '|:' : over ? '||' : '|'}${first}`;
}
