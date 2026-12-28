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

/** What the endings' item does at a bar: the piece it makes, the endings as they are shown, and whether they go. */
export interface EndingsEdit {
  piece: EditorPiece;
  endings: { first: BarSpan; second: BarSpan };
  removes: boolean;
}

/**
 * Why no endings can stand in a repeat: on its first bar nothing would be left to repeat (`short`: it has no other), no bar is
 * free after it, or it starts with a pick-up, whose missing beats only the piece's last bar can leave out.
 */
export type NoEndings = 'first' | 'short' | 'room' | 'pickup';

/**
 * First and second endings in the repeat bar `from` lies in (core_09.AC117). The first runs from `from` to the repeat's end; the
 * second takes as many bars after it, or those up to `to` when picked bars go on past the repeat's end, and stops before the
 * next repeat. In a bar of an ending, or with picked bars inside them, it takes both away. Null outside a repeat. The second
 * may reach past the piece's last bar: the piece grows for it, as for a note.
 */
export function endingsAt(piece: EditorPiece, from: number, maxBars: number, to = from): EndingsEdit | NoEndings | null {
  const repeats = repeatsOf(piece), r = repeatAt(piece, from);
  if (!r) return null;
  const free = (repeats.find((o) => o.startBar > r.startBar)?.startBar ?? maxBars) - 1, last = Math.min(to, free);
  const put = (next: EditorRepeat) => withRepeats(piece, repeats.map((o) => (o.startBar === r.startBar ? next : o)));
  if (r.endings && from >= r.endings.first.startBar && last <= r.endings.second.endBar) return { piece: put({ startBar: r.startBar, endBar: r.endBar }), endings: r.endings, removes: true };
  if (r.startBar === r.endBar) return 'short';
  if (from === r.startBar) return 'first';
  if (piece.pickup && r.startBar === 0) return 'pickup';
  const count = r.endBar - from + 1;
  const made = withEndings(r, count, Math.min(last > r.endBar ? last - r.endBar : count, free - r.endBar));
  return made.endings ? { piece: put(made), endings: made.endings, removes: false } : 'room';
}

/** The bars of a repeat before its endings, of its first ending and of its second; with none all are before. */
const partsOf = (r: EditorRepeat): [number, number, number] => {
  const all = r.endBar - r.startBar + 1, first = r.endings ? r.endBar - r.endings.first.startBar + 1 : 0;
  return [all - first, first, r.endings ? r.endings.second.endBar - r.endBar : 0];
};

/** The repeat from `startBar` with these bars in its parts; one with no bar left is none. */
const ofParts = (startBar: number, [body, first, second]: readonly number[]): EditorRepeat[] =>
  (body! + first! < 1 ? [] : [withEndings({ startBar, endBar: startBar + body! + first! - 1 }, first!, second!)]);

/** The repeats once `count` bars were put in before bar `at`: one round them gets longer, and so does the ending they stand in. */
export function repeatsWithBars(repeats: readonly EditorRepeat[], at: number, count: number): EditorRepeat[] {
  const shift = (bar: number) => (bar >= at ? bar + count : bar);
  return repeats.map((r) => {
    const span = { startBar: shift(r.startBar), endBar: shift(r.endBar) };
    // bars right before the second ending's first bar are in the second ending: nothing stands between the two
    return r.endings ? withEndings(span, span.endBar - shift(r.endings.first.startBar) + 1, shift(r.endings.second.endBar) - span.endBar) : span;
  });
}

/**
 * The repeats once bars `from` to `to` are taken out. One whose first bar goes, goes, and so does one with no endings whose last
 * bar goes. An ending keeps the bars it has left; with none left in one the endings go, and the repeat keeps its other bars.
 */
export function repeatsWithoutBars(repeats: readonly EditorRepeat[], from: number, to: number): EditorRepeat[] {
  const out = (bar: number) => bar >= from && bar <= to, shift = (bar: number) => (bar > to ? bar - (to - from + 1) : bar);
  return repeats.filter((r) => !out(r.startBar) && (r.endings || !out(r.endBar))).flatMap((r) => {
    let start = r.startBar;
    const left = partsOf(r).map((bars) => {
      const end = start + bars - 1, gone = Math.max(0, Math.min(end, to) - Math.max(start, from) + 1);
      start = end + 1;
      return bars - gone;
    });
    return ofParts(shift(r.startBar), left);
  });
}

/**
 * The repeats once `count` bars stand in place of bars `from` to `to`: written over inside one part of a repeat (before its
 * endings, or in one of them) that part gets longer or shorter; over an edge of a part, as cut and put in.
 */
export function repeatsReplaced(repeats: readonly EditorRepeat[], from: number, to: number, count: number): EditorRepeat[] {
  const more = count - (to - from + 1);
  if (more === 0) return [...repeats];
  return repeats.flatMap((r) => {
    let start = r.startBar;
    const parts = partsOf(r), into = parts.findIndex((bars) => {
      const inside = from >= start && to < start + bars;
      start += bars;
      return inside;
    });
    if (into < 0) return repeatsWithBars(repeatsWithoutBars([r], from, to), from, count);
    return ofParts(r.startBar, parts.map((bars, i) => (i === into ? bars + more : bars)));
  });
}

/**
 * The repeats in another time: `at` gives the new place of an old bar's start or end, and whether a bar line stands there. The
 * endings go where one of their edges is no bar line any more: the second time through would enter or leave them in the middle
 * of a bar. A repeat that no longer stands clear of the one before it goes.
 */
export function repeatsRebarred(repeats: readonly EditorRepeat[], at: (bar: number, side: 'start' | 'end') => { bar: number; line: boolean }, bars: number): EditorRepeat[] {
  return repeats
    .map((r) => {
      const start = at(r.startBar, 'start'), end = at(r.endBar, 'end'), span = { startBar: start.bar, endBar: end.bar };
      if (!r.endings) return span;
      const first = at(r.endings.first.startBar, 'start'), second = at(r.endings.second.endBar, 'end');
      return start.line && end.line && first.line && second.line ? withEndings(span, end.bar - first.bar + 1, second.bar - end.bar) : span;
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
