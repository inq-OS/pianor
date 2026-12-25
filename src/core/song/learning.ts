import { rowPlay } from './outline.ts';
import type { SongRow } from './resolve.ts';

/** What a song asks to learn next (ft_1_36 rule 15): a piece, by the row it first stands on, or the whole song. */
export type SongStep = { kind: 'piece'; row: string; piece: string } | { kind: 'whole' };

/** Where a player is in learning a song (rule 15). */
export interface SongLearning {
  /** The pieces to learn, in song order, each once: a repeat is learned with the piece it repeats. */
  pieces: { row: string; piece: string }[];
  /** How many of them are learned. */
  learned: number;
  /** Every piece and then the whole song learned. */
  done: boolean;
  /** The next step, or null once the song is learned or holds nothing to learn. */
  next: SongStep | null;
}

/**
 * A song is learned piece by piece in song order, then whole (ft_1_36 rule 15). `rows` is the song's outline with the
 * player's switches: a part that is off, a blank and a missing piece are not asked. `learned` says whether a piece is
 * learned, `wholeLearned` whether the whole song is, as it plays now. Nothing is locked by it: any piece may be picked.
 */
export function songLearning(rows: readonly SongRow[], learned: (piece: string) => boolean, wholeLearned: boolean): SongLearning {
  const pieces: SongLearning['pieces'] = [];
  for (const row of rows) {
    const what = rowPlay(row, rows);
    if (what?.kind === 'piece' && !pieces.some((p) => p.piece === what.piece)) pieces.push({ row: row.id, piece: what.piece });
  }
  const open = pieces.filter((p) => !learned(p.piece));
  const done = pieces.length > 0 && open.length === 0 && wholeLearned;
  const next: SongStep | null = open[0] ? { kind: 'piece', ...open[0] } : pieces.length > 0 && !wholeLearned ? { kind: 'whole' } : null;
  return { pieces, learned: pieces.length - open.length, done, next };
}

/**
 * Whether the whole song, learned at `whole`, is still learned with these pieces: a part first learned after it (one
 * written since, or never learned while it was off) was not in what was learned, so the whole is asked once more. Times are ISO 8601; a piece
 * learned before its time was kept counts as learned first.
 */
export function wholeStands(whole: string | undefined, pieces: readonly (string | undefined)[]): boolean {
  return whole === undefined || pieces.every((at) => at === undefined || Date.parse(at) <= Date.parse(whole));
}

/** The piece of a song that follows `piece` in learning it: the first after it that is not learned, else the first before it; null when none is left. */
export function pieceAfter(learning: Pick<SongLearning, 'pieces'>, piece: string, learned: (piece: string) => boolean): string | null {
  const at = learning.pieces.findIndex((p) => p.piece === piece);
  const order = [...learning.pieces.slice(at + 1), ...learning.pieces.slice(0, Math.max(0, at))];
  return order.find((p) => p.piece !== piece && !learned(p.piece))?.piece ?? null;
}
