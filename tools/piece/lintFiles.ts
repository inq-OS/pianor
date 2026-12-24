import { printedBar, type LevelDefinition } from '../../src/core/chart';
import { profileOf, type Profile } from '../../src/core/difficulty';
import type { Difficulty } from '../../src/core/difficulty';
import type { Diagnostic } from '../../src/core/piece/diagnostics';
import { dirname, join } from 'node:path';
import { pieceFactsOf, type PieceFacts } from '../../src/core/song/resolve';
import { checkBandTune, listBandTunes } from './band';
import { checkPieceFolder, listPieceFolders } from './folder';
import { loadLadders } from './ladders';
import { lintSongs } from './songs';

export interface PieceLint {
  id: string;
  level: number;
  difficulty: Difficulty;
  /** The `difficulty` a person confirmed in the meta file (d138), if any. */
  confirmedDifficulty?: number;
  /** Levels this piece passes without errors, so pieces can be matched to a level automatically. */
  fitsLevels: number[];
  /** Its demand on each concept ladder and what no ladder holds, at the bar as printed (core_22), when the ladders were found. */
  demand?: Pick<Profile, 'demand' | 'beyond'>;
  diagnostics: Diagnostic[];
}

export interface LintReport {
  /** Pieces found (folders with a piece.abc). */
  pieces: number;
  linted: PieceLint[];
  /** Songs found (folders with a song.json) beside the pieces (ft_1_36 rule 14). */
  songs: number;
  /** Everything reported, including compile problems of pieces that could not be linted and the songs' problems. */
  diagnostics: Diagnostic[];
}

/**
 * Compile and lint every `<piecesDir>/<id>/piece.abc` against the level named in its meta file.
 * A piece that does not compile is reported but not linted; a piece whose level is missing from the table is an error.
 * The parts of every tune of the band in `band` beside the pieces folder too, held against each other (ft_1_83).
 * Then every song in `songsDir` (by default `songs` beside the pieces folder) is checked against the pieces that compiled.
 * Each piece's demand on the concept ladders in `laddersDir` (by default `ladders` beside the pieces folder) is given too.
 */
export function lintPieces(piecesDir: string, levels: readonly LevelDefinition[], songsDir = join(dirname(piecesDir), 'songs'), laddersDir = join(dirname(piecesDir), 'ladders')): LintReport {
  const report: LintReport = { pieces: 0, linted: [], songs: 0, diagnostics: [] };
  const ladders = loadLadders(laddersDir);
  const facts = new Map<string, PieceFacts>();
  for (const folder of listPieceFolders(piecesDir)) {
    report.pieces++;
    const check = checkPieceFolder(piecesDir, folder, levels);
    report.diagnostics.push(...check.diagnostics);
    const { compiled, level, difficulty } = check;
    if (compiled?.chart) facts.set(compiled.chart.id, pieceFactsOf(compiled.chart));
    if (!compiled?.meta || !level || !difficulty) continue; // it did not compile, or its level is unknown: already reported
    const confirmed = compiled.meta.difficulty;
    const profile = compiled.chart && ladders.length > 0 ? profileOf(compiled.chart, ladders) : undefined;
    report.linted.push({
      id: compiled.meta.id, level: compiled.meta.level, difficulty, ...(confirmed === undefined ? {} : { confirmedDifficulty: confirmed }), fitsLevels: check.fitsLevels,
      ...(profile ? { demand: { demand: profile.demand, beyond: profile.beyond.map((b) => ({ ...b, bar: printedBar(compiled.chart!, b.bar) })) } } : {}), diagnostics: check.lint,
    });
  }
  // the band's tunes (ft_1_83) stand beside the pieces: each of their parts is a piece
  const bandDir = join(dirname(piecesDir), 'band');
  for (const tune of listBandTunes(bandDir)) {
    const { pieces, diagnostics } = checkBandTune(bandDir, tune, levels);
    report.pieces += pieces.length;
    report.diagnostics.push(...diagnostics);
    report.linted.push(...pieces.map(({ meta, check }) => ({ id: meta.id, level: meta.level, difficulty: check.difficulty!, fitsLevels: check.fitsLevels, diagnostics: [] })));
  }
  const songs = lintSongs(songsDir, (id) => facts.get(id));
  report.songs = songs.songs.length;
  report.diagnostics.push(...songs.diagnostics);
  return report;
}

/** "ladders: reading 52, values 13, intervals 9; beyond them: interval wider (bar 12)": a piece's demand for piece:lint. */
export function demandLine(found: NonNullable<PieceLint['demand']>): string {
  const levels = Object.entries(found.demand).map(([id, level]) => `${id} ${level}`).join(', ');
  const beyond = found.beyond.map((b) => `${b.thing} (bar ${b.bar})`).join(', ');
  return `ladders: ${levels}${beyond ? `; beyond them: ${beyond}` : ''}`;
}
