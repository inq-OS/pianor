/**
 * Own songs as files (ft_1_36 rule 14): one JSON "song file" holds the song and every own piece it points at, each as its
 * own piece file, so a song goes to another device whole. Pure: text in, text out. A bad file comes back as a reason.
 */
import { z } from 'zod';
import { exportPieceFile, importPieceFile, type PieceFile } from '../editor/pieceFile.ts';
import { songSchema, walkSong, type Song, type SongNode } from './schema.ts';

/** Marks the file as a Pianor song file. */
export const SONG_FILE_KIND = 'pianor-song';
export const SONG_FILE_VERSION = 1;

const songFileSchema = z.object({
  kind: z.literal(SONG_FILE_KIND),
  schemaVersion: z.literal(SONG_FILE_VERSION),
  song: songSchema,
  /** The song's pieces, each a piece file of its own version (`editor/pieceFile.ts`). */
  pieces: z.array(z.unknown()),
});

export type SongImportRefusal =
  | 'not-a-song' // not JSON, or not made by Pianor as a song file
  | 'newer-version' // the song or one of its pieces was written by a newer Pianor
  | 'invalid'; // a song file whose content is wrong

export type SongImportResult = { ok: true; song: Song; pieces: PieceFile[] } | { ok: false; reason: SongImportRefusal };

/** The ids of the pieces a song points at, in song order. */
export function piecesOf(song: Song): string[] {
  return walkSong(song.nodes).flatMap(({ node }) => (node.kind === 'piece' ? [node.piece] : []));
}

/** The song and its pieces as the text of a song file; `pieceOf` gives an own piece (a piece that is not one stays a name). */
export function exportSongFile(song: Song, pieceOf: (id: string) => PieceFile | undefined): string {
  const pieces = piecesOf(song).flatMap((id): unknown[] => {
    const piece = pieceOf(id);
    return piece ? [JSON.parse(exportPieceFile(piece))] : [];
  });
  return `${JSON.stringify({ kind: SONG_FILE_KIND, schemaVersion: SONG_FILE_VERSION, song, pieces }, null, 2)}\n`;
}

/** A file name for the download: the song's id. */
export function songFileName(id: string): string {
  return `${id}.pianor-song.json`;
}

/** Reads the text of a song file: every piece in it must be a good piece file, and each is one the song points at. */
export function importSongFile(text: string): SongImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not-a-song' };
  }
  if (typeof raw !== 'object' || raw === null || (raw as { kind?: unknown }).kind !== SONG_FILE_KIND) return { ok: false, reason: 'not-a-song' };
  const version = (raw as { schemaVersion?: unknown }).schemaVersion;
  if (typeof version === 'number' && version > SONG_FILE_VERSION) return { ok: false, reason: 'newer-version' };
  const parsed = songFileSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: 'invalid' };
  const pieces: PieceFile[] = [];
  const wanted = new Set(piecesOf(parsed.data.song));
  for (const entry of parsed.data.pieces) {
    const read = importPieceFile(JSON.stringify(entry));
    if (!read.ok) return { ok: false, reason: read.reason === 'newer-version' ? 'newer-version' : 'invalid' };
    // a piece twice in the file, or one the song does not hold, is no file this game wrote
    if (!wanted.delete(read.file.id)) return { ok: false, reason: 'invalid' };
    pieces.push(read.file);
  }
  return { ok: true, song: parsed.data.song, pieces };
}

/**
 * The song as a new own song: its id and title, and its pieces under the ids they were saved with here. A piece the file did
 * not hold gets an id no piece has, so it shows as missing and never takes up a piece of this device by its name.
 */
export function importedSong(song: Song, id: string, title: string, savedAs: ReadonlyMap<string, string>): Song {
  const nodes = (list: readonly SongNode[]): SongNode[] => list.map((node) => {
    if (node.kind === 'group') return { ...node, nodes: nodes(node.nodes) };
    return node.kind === 'piece' ? { ...node, piece: savedAs.get(node.piece) ?? `${id}-missing-${node.id}` } : node;
  });
  const { titles, ...rest } = song;
  return { ...rest, ...(titles && title === song.title ? { titles } : {}), id, title, status: 'approved', source: 'own', license: 'NaN', nodes: nodes(song.nodes) };
}
