/**
 * A passage at twice or half its lengths (ft_1_02g.AC11): the picked notes' lengths and the time between them, from the first
 * of them on, so a tune written in quarters becomes one in eighths. Pure, one call is one undo step.
 */
import { barStartTick, LENGTH_TICKS, refKey, refOf, type EditorPiece, type NoteRef } from './model';
import { longNotes, type LongNote } from './longNotes';
import { moveTo } from './movePick';
import type { NotesEdit } from './noteEdits';
import { wholeChords } from './pick';

/** The shortest step a note starts on and lasts. */
const STEP = LENGTH_TICKS.sixteenth;

/**
 * The notes given, with their chords, at `factor` times their lengths and distances from `from` (a bar), or from the first of
 * them. The piece gets the bars a longer passage needs. Refused when a note would start or end between the sixteenths, would
 * meet another note, or the piece would grow past its most bars.
 */
export function scaleNotes(piece: EditorPiece, refs: readonly NoteRef[], factor: 2 | 0.5, from?: number): NotesEdit {
  const chords = wholeChords(piece, refs), notes = longNotes(piece, new Set(chords.map(refKey)));
  if (notes.length === 0) return { ok: false, reason: 'no-note', at: [] };
  const start = from === undefined ? Math.min(...notes.map((n) => n.at)) : barStartTick(piece, from);
  const to = ({ parts, at, ticks }: LongNote) => ({ hand: parts[0]!.hand, at: start + (at - start) * factor, ticks: ticks * factor });
  const wrong = notes.filter((n) => (to(n).at - start) % STEP !== 0 || to(n).ticks % STEP !== 0);
  if (wrong.length > 0) return { ok: false, reason: 'no-length', at: wrong.flatMap((n) => n.parts.map(refOf)) };
  return moveTo(piece, chords, to);
}
