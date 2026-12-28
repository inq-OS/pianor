/**
 * Bars written over in one hand of the piece: the other hand, the bar lines, the keys, the times and the repeats stay as they
 * are. Pure, like bars.ts, whose clips it writes.
 */
import { clearBars, withClipLines, type Clip } from './bars';
import { barLength, handsOf, keepInBars, LENGTH_TICKS, MAX_BARS, placedRests, withRests, type Edit, type EditorHand, type EditorPiece } from './model';

/** The clip's notes, rests and lines of one hand, as those of `hand`: the hand itself where the clip has it, else the one hand it has. */
function clipFor(clip: Clip, hand: EditorHand): Clip {
  const source = clip.hands.includes(hand) ? hand : clip.hands[0]!;
  const of = <T extends { hand: EditorHand }>(all: readonly T[] | undefined): T[] => (all ?? []).filter((e) => e.hand === source).map((e) => ({ ...e, hand }));
  return { ...clip, hands: [hand], hand, notes: of(clip.notes), rests: of(clip.rests), slurs: of(clip.slurs), octaves: of(clip.octaves), wedges: of(clip.wedges) };
}

/**
 * The clip written over `count` bars of `hand` from bar `at`, again and again until they are full, the last time cut where
 * they end. A clip of both hands gives its notes of that hand; one of the other hand is written on this one. Bars past the
 * piece's end are added. Refused whole when a note does not fit in its new bar (a shorter time, a pick-up).
 */
export function pasteHand(before: EditorPiece, at: number, clip: Clip, hand: EditorHand, count = clip.bars): Edit {
  if (!handsOf(before).includes(hand)) return { ok: false, reason: 'hand' };
  if (!Number.isInteger(at) || at < 0 || at > before.bars || count < 1) return { ok: false, reason: 'bar' };
  const end = at + count;
  if (end > MAX_BARS) return { ok: false, reason: 'bars-full' };
  const own = clipFor(clip, hand);
  const cleared = clearBars({ ...before, bars: Math.max(before.bars, end) }, { from: at, to: end - 1, hands: [hand] });
  const starts = Array.from({ length: Math.ceil(count / clip.bars) }, (_, i) => at + i * clip.bars);
  const put = <T extends { bar: number }>(all: readonly T[]): T[] => starts.flatMap((from) => all.map((e) => ({ ...e, bar: from + e.bar }))).filter((e) => e.bar < end);
  const notes = put(own.notes), rests = put(own.rests);
  const piece = keepInBars(withRests({ ...cleared, notes: [...cleared.notes, ...notes] }, [...placedRests(cleared), ...rests]));
  // no room for the short last bar a pick-up needs: its other notes would have to move
  if (piece.pickup !== before.pickup) return { ok: false, reason: 'bars-full' };
  if ([...notes, ...rests].some((e) => e.start + LENGTH_TICKS[e.length] > barLength(piece, e.bar))) return { ok: false, reason: 'bar-line' };
  return { ok: true, piece: starts.reduce((next, from) => withClipLines(next, own, from), piece) };
}
