/**
 * A changed tempo, key or meter of a song, a group or a piece, with the player's own pieces it changes (ft_1_36 rule 4): a
 * piece holds its own numbers and notes, so a tempo is written into every piece that follows the row, and a key moves their
 * notes. A meter is never written into a piece. Pure.
 */
import { setBpm, type EditorPiece } from '../editor/model.ts';
import { transposePiece } from '../editor/transpose.ts';
import { setValue } from './edit.ts';
import type { SongRow } from './resolve.ts';
import type { Song, SongValues } from './schema.ts';

type Field = keyof SongValues;

export interface SongChange {
  song: Song;
  /** The pieces that change, by piece id, in song order. */
  pieces: ReadonlyMap<string, EditorPiece>;
  /** The pieces a new key would put off the keyboard, each with its first such bar (from 1): the change is refused. */
  refused: { piece: string; name: string; bar: number }[];
}

/** The piece rows that take the value of row `id` (the song's for null): the row itself, or those under it that set none on the way. */
export function followers(rows: readonly SongRow[], id: string | null, field: Field): SongRow[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const follows = (row: SongRow): boolean => {
    if (row.id === id) return true;
    if (row[field].own) return false;
    if (row.parent === null) return id === null;
    return follows(byId.get(row.parent)!);
  };
  return rows.filter((r) => r.kind === 'piece' && follows(r));
}

/**
 * Row `id` (the song itself for null) with a value set, or following again with `undefined`. `rows` is the song resolved,
 * `pieceOf` the player's own pieces; a piece that is not one of them is left as it is.
 */
export function changeValue<F extends Field>(song: Song, rows: readonly SongRow[], id: string | null, field: F, value: SongValues[F] | undefined, pieceOf: (id: string) => EditorPiece | undefined): SongChange {
  const row = id === null ? undefined : rows.find((r) => r.id === id);
  const parent = row?.[field].parent as SongValues[F] | undefined;
  const taken = value ?? parent;
  const follow = row !== undefined && JSON.stringify(taken) === JSON.stringify(parent);
  // a piece says its value in its own numbers, never in the song's file as well
  const next = setValue(song, id, field, row && (follow || row.kind === 'piece') ? undefined : value);
  const pieces = new Map<string, EditorPiece>();
  const refused: SongChange['refused'] = [];
  if (field === 'meter' || taken === undefined) return { song: next, pieces, refused };
  for (const { piece: pieceId, name } of followers(rows, id, field)) {
    const piece = pieceId === undefined ? undefined : pieceOf(pieceId);
    if (!piece || pieceId === undefined) continue;
    if (field === 'bpm') {
      const paced = setBpm(piece, taken as number);
      if (paced.bpm !== piece.bpm) pieces.set(pieceId, paced);
      continue;
    }
    const { fifths, mode } = taken as SongValues['key'];
    if (piece.fifths === fifths && piece.mode === mode) continue;
    const moved = transposePiece(piece, fifths, mode);
    if (moved.ok) pieces.set(pieceId, moved.piece);
    else refused.push({ piece: pieceId, name, bar: moved.bar + 1 });
  }
  return { song: next, pieces, refused };
}
