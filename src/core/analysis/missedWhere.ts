import type { DayString, PieceId } from '../contracts';
import type { PracticeLog } from '../progression/practiceLog';

/**
 * Where each note is missed (ft_1_26.AC14): the pieces and bars behind a line of the Notes page, so a lesson can go
 * straight to the place. Pure: a function of the practice log.
 */

/** A piece a note is missed in: how often, and in which bars (from 0), the most missed first. */
export interface MissedPiece {
  readonly piece: PieceId;
  readonly missed: number;
  readonly bars: readonly { readonly bar: number; readonly missed: number }[];
}

/**
 * Per missed note (its MIDI number) the pieces it was not right the first time in, on the days from `since` (every day
 * kept with null): the most missed first, then the one played last.
 */
export function missedWhere(log: Pick<PracticeLog, 'bars'>, since: DayString | null, dayOf: (iso: string) => DayString): Map<number, MissedPiece[]> {
  const notes = new Map<number, Map<PieceId, { bars: Map<number, number>; last: number }>>();
  log.bars.forEach((play, at) => {
    if (play.misses.length === 0 || (since !== null && dayOf(play.at) < since)) return;
    for (const { midi } of play.misses) {
      const pieces = notes.get(midi) ?? new Map<PieceId, { bars: Map<number, number>; last: number }>();
      notes.set(midi, pieces);
      const piece = pieces.get(play.pieceId) ?? { bars: new Map<number, number>(), last: at };
      pieces.set(play.pieceId, piece);
      piece.bars.set(play.bar, (piece.bars.get(play.bar) ?? 0) + 1);
      piece.last = at;
    }
  });
  return new Map([...notes].map(([midi, pieces]) => [midi, [...pieces]
    .map(([piece, { bars, last }]) => ({
      piece,
      last,
      missed: [...bars.values()].reduce((sum, n) => sum + n, 0),
      bars: [...bars].map(([bar, missed]) => ({ bar, missed })).sort((a, b) => b.missed - a.missed || a.bar - b.bar),
    }))
    .sort((a, b) => b.missed - a.missed || b.last - a.last)
    .map(({ piece, missed, bars }) => ({ piece, missed, bars }))]));
}
