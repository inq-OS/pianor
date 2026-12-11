/**
 * The corpus of old teaching books (core_08 rule 19): `content/corpus/<book>/<id>/` holds one typed piece, in the
 * format of every piece (`piece.abc`, `piece.meta.json`). It is content for the fit and for mining, not for the song
 * list, so nothing that sweeps `content/pieces` reads it; this is the one place that lists it.
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { LevelDefinition } from '../../src/core/chart/index.ts';
import { listPieceFolders } from '../piece/folder.ts';

export interface CorpusPiece {
  /** The book's folder name, which is the `book` of the piece's meta. */
  book: string;
  /** The piece's folder inside the book, which is its id. */
  folder: string;
  /** The book's folder: `checkPieceFolder(dir, folder, levels)` reads the piece. */
  dir: string;
}

/** Every piece of the corpus under `corpusDir`, by book and then by folder name. */
export function listCorpus(corpusDir: string): CorpusPiece[] {
  if (!existsSync(corpusDir)) return [];
  return readdirSync(corpusDir)
    .filter((book) => statSync(join(corpusDir, book)).isDirectory())
    .sort()
    .flatMap((book) => listPieceFolders(join(corpusDir, book)).map((folder) => ({ book, folder, dir: join(corpusDir, book) })));
}

/**
 * The level table a book is checked against: the game's own, without its hand positions. A level's `fingerings` say
 * which finger the game teaches on a key; a book prints its own fingers, and they are kept as printed.
 */
export function corpusLevels(levels: readonly LevelDefinition[]): LevelDefinition[] {
  return levels.map((level) => ({ ...level, fingerings: {} }));
}
