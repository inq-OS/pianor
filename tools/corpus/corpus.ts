/**
 * The corpus of old teaching books (core_08 rules 19 and 20): `content/corpus/<book>/<id>/` holds one piece and its
 * `piece.meta.json`. A typed piece is in the format of every piece (`piece.abc`); an open score file someone else
 * encoded is kept as the chart read from it (`score.chart.json`). It is content for the fit and for mining, not for the song list, so nothing
 * that sweeps `content/pieces` reads it; this is the one place that lists and reads it.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseChart, pieceMetaSchema, type Chart, type LevelDefinition, type PieceMeta } from '../../src/core/chart/index.ts';
import { checkPieceFolder } from '../piece/folder.ts';
import { OPEN_SCORE_FILE } from './openImport.ts';

export interface CorpusPiece {
  /** The book's folder name, which is the `book` of the piece's meta. */
  book: string;
  /** The piece's folder inside the book, which is its id. */
  folder: string;
  /** The book's folder, which holds the piece's folder. */
  dir: string;
  /** The file the notes are in: `piece.abc` for a typed piece, `score.chart.json` for an open score file. */
  file: 'piece.abc' | typeof OPEN_SCORE_FILE;
}

/** Every piece of the corpus under `corpusDir`, by book and then by folder name. */
export function listCorpus(corpusDir: string): CorpusPiece[] {
  if (!existsSync(corpusDir)) return [];
  return readdirSync(corpusDir)
    .filter((book) => statSync(join(corpusDir, book)).isDirectory())
    .sort()
    .flatMap((book) => {
      const dir = join(corpusDir, book);
      return readdirSync(dir).sort().flatMap((folder): CorpusPiece[] => {
        const file = (['piece.abc', OPEN_SCORE_FILE] as const).find((name) => existsSync(join(dir, folder, name)));
        return file ? [{ book, folder, dir, file }] : [];
      });
    });
}

export interface CorpusRead {
  /** The piece's notes, every printed bar once (rule 19); null when it could not be read. */
  chart: Chart | null;
  meta: PieceMeta | null;
  /** Why the piece cannot be used, each with its file; empty when it can. */
  errors: string[];
}

/** One corpus piece as a chart and its meta: a typed piece is compiled, an open score file's kept chart is parsed. */
export function readCorpusPiece(piece: CorpusPiece, levels: readonly LevelDefinition[]): CorpusRead {
  if (piece.file === 'piece.abc') {
    const check = checkPieceFolder(piece.dir, piece.folder, levels);
    const errors = check.diagnostics.filter((d) => d.severity === 'error').map((d) => `${d.file}: ${d.message}`);
    return { chart: check.compiled?.chart ?? null, meta: check.compiled?.meta ?? null, errors };
  }
  const errors: string[] = [];
  const json = (name: string): unknown => {
    const path = join(piece.dir, piece.folder, name);
    if (!existsSync(path)) return errors.push(`${piece.folder}/${name}: missing`), undefined;
    try {
      return JSON.parse(readFileSync(path, 'utf-8')) as unknown;
    } catch (e) {
      return errors.push(`${piece.folder}/${name}: ${e instanceof Error ? e.message : String(e)}`), undefined;
    }
  };
  const metaJson = json('piece.meta.json');
  const meta = metaJson === undefined ? null : pieceMetaSchema.safeParse(metaJson);
  if (meta && !meta.success) errors.push(...meta.error.issues.map((i) => `${piece.folder}/piece.meta.json: ${i.path.join('.')}: ${i.message}`));
  const chartJson = json(piece.file);
  const chart = chartJson === undefined ? null : parseChart(chartJson);
  if (chart && !chart.ok) errors.push(...chart.errors.map((e) => `${piece.folder}/${piece.file}: ${e}`));
  return { chart: chart?.ok ? chart.chart : null, meta: meta?.success ? meta.data : null, errors };
}

/** The first and last of the 61 keys (C2, C7) and the first and last key of a piano (A0, C8). */
const FIRST_OF_61 = 36;
const LAST_OF_61 = 96;
const FIRST_OF_PIANO = 21;
const LAST_OF_PIANO = 108;

/**
 * The level table a book is checked against: the game's own, without its hand positions. A level's `fingerings` say
 * which finger the game teaches on a key; a book prints its own fingers, and they are kept as printed. A level that
 * reaches the first or the last of the 61 keys goes on to the piano's: a book was written for a whole piano, and its
 * notes keep their true height.
 */
export function corpusLevels(levels: readonly LevelDefinition[]): LevelDefinition[] {
  return levels.map((level) => ({
    ...level,
    fingerings: {},
    range: {
      low: level.range.low === FIRST_OF_61 ? FIRST_OF_PIANO : level.range.low,
      high: level.range.high === LAST_OF_61 ? LAST_OF_PIANO : level.range.high,
    },
  }));
}
