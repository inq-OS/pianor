/**
 * Bars written over in one hand of the piece: the other hand, the bar lines, the keys, the times and the repeats stay as they
 * are. Pure, like bars.ts, whose clips it writes.
 */
import { clearBars, withClipLines, type Clip } from './bars';
import { clefsPerBar, handsClefs, withClefsPerBar } from './handClefs';
import { fittedLines } from './handLines';
import { barLength, handsOf, keepInBars, LENGTH_TICKS, MAX_BARS, placedRests, withRests, type Edit, type EditorHand, type EditorNote, type EditorPiece } from './model';
import { tieTargetOf } from './ties';

/**
 * The clip's notes, rests and lines of one hand, as those of `hand`: the hand itself where the clip has it, else the one hand
 * it has, without its finger numbers and its clefs, which are another hand's.
 */
function clipFor(clip: Clip, hand: EditorHand): Clip {
  const source = clip.hands.includes(hand) ? hand : clip.hands[0]!;
  const of = <T extends { hand: EditorHand }>(all: readonly T[] | undefined): T[] => (all ?? []).filter((e) => e.hand === source).map((e) => ({ ...e, hand }));
  const notes = source === hand ? of(clip.notes) : of(clip.notes).map(withoutFinger);
  const bare = { ...clip };
  if (source !== hand) delete bare.clefs;
  return { ...bare, hands: [hand], hand, notes, rests: of(clip.rests), slurs: of(clip.slurs), octaves: of(clip.octaves), wedges: of(clip.wedges) };
}

function withoutFinger(note: EditorNote): EditorNote {
  const free = { ...note };
  delete free.finger;
  delete free.fingerAuto;
  return free;
}

/** The clip's first `bars` bars: a slur only when it lies in them whole, an octave line or a wedge as far as they go, as `copyBars` has them. */
function firstBars(clip: Clip, bars: number): Clip {
  if (bars >= clip.bars) return clip;
  const inside = (e: { bar: number }) => e.bar < bars;
  const notes = clip.notes.filter(inside), held = { ...clip, notes };
  return { ...held, bars, rests: clip.rests.filter(inside), slurs: (clip.slurs ?? []).filter((s) => inside(s.to)), octaves: fittedLines(held, clip.octaves), wedges: fittedLines(held, clip.wedges), ...(clip.clefs ? { clefs: clip.clefs.slice(0, bars) } : {}) };
}

/**
 * The ties of a hand after `copies` were written over its bars: one inside a copy stays, one into the bars, out of them or from
 * one copy to the next goes, since the notes there are struck as they were where they were copied.
 */
function tiesInside(before: EditorPiece, piece: EditorPiece, hand: EditorHand, copies: readonly { from: number; bars: number }[]): EditorPiece {
  const copyOf = (bar: number) => copies.findIndex((c) => bar >= c.from && bar < c.from + c.bars);
  const loose = (n: EditorNote) => {
    if (!n.tieNext || n.hand !== hand) return false;
    const own = copyOf(n.bar), into = tieTargetOf(piece, n);
    if (own >= 0) return !into || copyOf(into.bar) !== own;
    return [into, tieTargetOf(before, n)].some((target) => target && copyOf(target.bar) >= 0);
  };
  return { ...piece, notes: piece.notes.map((n) => {
    if (!loose(n)) return n;
    const free = { ...n };
    delete free.tieNext;
    return free;
  }) };
}

/**
 * The clip written over `count` bars of `hand` from bar `at`, again and again until they are full, the last time cut where
 * they end; a tie never joins them to the notes around them. A clip of both hands gives its notes of that hand; one of the other hand is written on this one. Bars past the
 * piece's end are added. The bars bring the clefs that hand had where they were copied (core_09.AC114). Refused whole when a note does not fit in its new bar (a shorter time, a pick-up).
 */
export function pasteHand(before: EditorPiece, at: number, clip: Clip, hand: EditorHand, count = clip.bars): Edit {
  if (!handsOf(before).includes(hand)) return { ok: false, reason: 'hand' };
  if (!Number.isInteger(at) || at < 0 || at > before.bars || count < 1) return { ok: false, reason: 'bar' };
  const end = at + count;
  if (end > MAX_BARS) return { ok: false, reason: 'bars-full' };
  const own = clipFor(clip, hand);
  const cleared = clearBars({ ...before, bars: Math.max(before.bars, end) }, { from: at, to: end - 1, hands: [hand] });
  const copies = Array.from({ length: Math.ceil(count / clip.bars) }, (_, i) => {
    const from = at + i * clip.bars, part = firstBars(own, end - from);
    return { from, bars: part.bars, part };
  });
  const put = <T extends { bar: number }>(of: (part: Clip) => readonly T[]): T[] => copies.flatMap(({ from, part }) => of(part).map((e) => ({ ...e, bar: from + e.bar })));
  const notes = put((part) => part.notes), rests = put((part) => part.rests);
  const clefs = clefsPerBar(cleared);
  for (const { from, part } of copies) part.clefs?.forEach((bar, i) => { clefs[from + i] = handsClefs(clefs[from + i]!, bar, [hand]); });
  const piece = keepInBars(withClefsPerBar(withRests({ ...cleared, notes: [...cleared.notes, ...notes] }, [...placedRests(cleared), ...rests]), clefs));
  // no room for the short last bar a pick-up needs: its other notes would have to move
  if (piece.pickup !== before.pickup) return { ok: false, reason: 'bars-full' };
  if ([...notes, ...rests].some((e) => e.start + LENGTH_TICKS[e.length] > barLength(piece, e.bar))) return { ok: false, reason: 'bar-line' };
  return { ok: true, piece: copies.reduce((next, { from, part }) => withClipLines(next, part, from), tiesInside(before, piece, hand, copies)) };
}
