import type { PieceFile } from '../core/editor/pieceFile';
import { freeTitle } from '../core/editor/title';
import type { Song } from '../core/song/schema';
import { exportSongFile, importedSong, importSongFile, songFileName, type SongImportRefusal } from '../core/song/songFile';
import type { GameContext } from './context';

type Files = Pick<GameContext, 'files' | 'ownPieces' | 'ownSongs' | 'pieces'>;

/** An own song with its pieces as a file on the player's device (ft_1_36 rule 14); the file's name. */
export function saveSongFile({ files, ownPieces }: Files, song: Song): string {
  const name = songFileName(song.id);
  files.download(name, exportSongFile(song, (id): PieceFile | undefined => {
    const record = ownPieces.get(id);
    if (!record) return undefined;
    const { author, contentVersion, piece, abc, meta } = record;
    return { id, author, contentVersion, piece, abc, meta };
  }));
  return name;
}

/**
 * A song file as a new own song with new own pieces: ids and titles that are taken get the next free number, so nothing on
 * this device is replaced. A piece that cannot be kept takes back those saved before it, so half a song is never left.
 */
export async function addSongFile({ ownPieces, ownSongs, pieces }: Files, text: string): Promise<{ ok: true; song: Song; saved: boolean } | { ok: false; reason: SongImportRefusal }> {
  const read = importSongFile(text);
  if (!read.ok) return read;
  const taken = pieces.list().flatMap(({ chart }) => [chart.title, ...(chart.titles?.et ? [chart.titles.et] : [])]);
  const savedAs = new Map<string, string>();
  let allSaved = true;
  for (const file of read.pieces) {
    const result = await ownPieces.save(ownPieces.withFreeTitle(file.piece, taken), { author: file.author });
    if (!result.ok) {
      for (const id of savedAs.values()) await ownPieces.remove(id);
      return { ok: false, reason: 'invalid' };
    }
    allSaved &&= result.saved;
    savedAs.set(file.id, result.id);
  }
  const title = freeTitle(read.song.title, ownSongs.list().map((s) => s.title));
  const { song, saved } = await ownSongs.createFrom(title, (id) => importedSong(read.song, id, title, savedAs));
  return { ok: true, song, saved: saved && allSaved };
}
