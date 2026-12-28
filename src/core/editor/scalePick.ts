/**
 * A passage at twice or half its lengths (ft_1_02g.AC11): the picked notes' lengths and the time between them, from the first
 * of them on, so a tune written in quarters becomes one in eighths. Pure, one call is one undo step.
 */
import { barLength, barStartTick, LENGTH_TICKS, LENGTHS, MAX_BARS, refKey, refOf, type EditorLength, type EditorNote, type EditorPiece, type NoteRef } from './model';
import { moved } from './movePick';
import { placeAt } from './noteClip';
import type { NotesEdit } from './noteEdits';
import { wholeChords } from './pick';

/** The shortest step a note starts on. */
const STEP = LENGTH_TICKS.sixteenth;

/**
 * The notes given, with their chords, at `factor` times their lengths and distances from `from` (a bar), or from the first of
 * them. The piece gets the bars a longer passage needs. Refused when a note has no such length or start, would lie over a bar
 * line or another note, or the piece would grow past its most bars.
 */
export function scaleNotes(piece: EditorPiece, refs: readonly NoteRef[], factor: 2 | 0.5, from?: number): NotesEdit {
  const chords = wholeChords(piece, refs), held = new Set(chords.map(refKey));
  const picked = piece.notes.filter((n) => held.has(refKey(n)));
  if (picked.length === 0) return { ok: false, reason: 'no-note', at: [] };
  const tick = (n: EditorNote) => barStartTick(piece, n.bar) + n.start;
  const start = from === undefined ? Math.min(...picked.map(tick)) : barStartTick(piece, from);
  const lengthOf = (n: EditorNote): EditorLength | undefined => LENGTHS.find((l) => LENGTH_TICKS[l] === LENGTH_TICKS[n.length] * factor);
  const tickOf = (n: EditorNote) => start + (tick(n) - start) * factor;

  const wrong = picked.filter((n) => !lengthOf(n) || (tickOf(n) - start) % STEP !== 0);
  if (wrong.length > 0) return { ok: false, reason: 'no-length', at: wrong.map(refOf) };
  let grown = piece;
  // a last bar cut short by the pick-up is whole once another comes after it
  const outside = (n: EditorNote) => {
    const at = placeAt(grown, tickOf(n));
    return !at || (at.bar === grown.bars - 1 && at.start + LENGTH_TICKS[lengthOf(n)!] > barLength(grown, at.bar));
  };
  while (picked.some(outside)) {
    if (grown.bars >= MAX_BARS) return { ok: false, reason: 'bars-full', at: picked.filter(outside).map(refOf) };
    grown = { ...grown, bars: grown.bars + 1 };
  }
  return moved(grown, chords, (n) => ({ ...n, ...placeAt(grown, tickOf(n))!, length: lengthOf(n)! }));
}
