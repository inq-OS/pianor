/**
 * `npm run piece:coverage [-- --out <file.html>]`: which kinds of music the approved pieces cover at which
 * difficulty, as a heatmap page (by default test-logs/piece-coverage.html), and the gaps against the old teaching books
 * printed.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { difficultyOf } from '../../src/core/difficulty/index.ts';
import { corpusLevels, listCorpus, readCorpusPiece } from '../corpus/corpus.ts';
import { checkPieceFolder, listPieceFolders } from '../piece/folder.ts';
import { loadLevelsFile } from '../piece/levels.ts';
import { coverageOf, gapLines, renderCoverage, type CoveredPiece } from './pieceCoverage.ts';

const args = process.argv.slice(2);
const out = (args.includes('--out') ? args[args.indexOf('--out') + 1] : undefined) ?? 'test-logs/piece-coverage.html';

/** The song each piece is a part of, from the song files. */
function songsOfPieces(dir: string): Map<string, string> {
  const files = readdirSync(dir).map((id) => ({ id, file: join(dir, id, 'song.json') })).filter(({ file }) => existsSync(file));
  return new Map(files.flatMap(({ id, file }) => [...readFileSync(file, 'utf-8').matchAll(/"piece":\s*"([^"]+)"/g)].map((m) => [m[1]!, id] as const)));
}

const { levels } = loadLevelsFile('content/curriculum/levels.json');
const songs = songsOfPieces('content/songs');
const pieces = listPieceFolders('content/pieces').flatMap((folder): CoveredPiece[] => {
  const { chart, meta } = checkPieceFolder('content/pieces', folder, levels).compiled ?? {};
  if (!chart || meta?.status !== 'approved') return [];
  // The parts of a book's number share its number, two arrangements of one tune its title.
  const { book, number } = meta.generator.params ?? {};
  const song = songs.get(folder) ?? (typeof book === 'string' && typeof number === 'number' ? `${book} ${number}` : meta.title);
  return [{ song, points: difficultyOf(chart).score, chart }];
});
const bookLevels = corpusLevels(levels);
const books = listCorpus('content/corpus').flatMap((piece): CoveredPiece[] => {
  const { chart } = readCorpusPiece(piece, bookLevels);
  return chart ? [{ song: piece.folder, points: difficultyOf(chart).score, chart }] : [];
});

const coverage = coverageOf(pieces, books);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, renderCoverage(coverage));
console.log(`${out}: ${coverage.pieces} approved pieces, ${coverage.tunes} tunes, beside ${coverage.numbers} book numbers`);
const gaps = gapLines(coverage);
console.log(gaps.length ? `Gaps:\n${gaps.map((g) => `  ${g}`).join('\n')}` : 'No gaps.');
