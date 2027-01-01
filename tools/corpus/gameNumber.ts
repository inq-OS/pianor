/**
 * A number of an old teaching book as the game holds it (ft_1_59 rule 2): the corpus keeps the print, and what the game
 * needs is made here, on the way in. The one road for the check of the books (`bookCheck.ts`) and the build
 * (`tools/vite-pieces.ts`), so the number a student gets is the one that was checked.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Chart, LevelDefinition, PieceMeta } from '../../src/core/chart/index.ts';
import { difficultyOf } from '../../src/core/difficulty/index.ts';
import { fitToKeyboard, namedMoves } from '../../src/core/import/keyboardFit.ts';
import { withReadableClefs } from '../../src/core/import/readableClefs.ts';
import { withPrintedFine, withPrintedRepeats, type PrintedRepeats } from '../../src/core/import/printedRepeats.ts';
import { chartToAbc } from '../../src/core/import/toAbc.ts';
import { checkPiece, type PieceCheck } from '../../src/core/piece/check.ts';
import type { StyleList } from '../../src/core/properties/styles.ts';
import { corpusLevels, listCorpus, readCorpusPiece, type CorpusPiece } from './corpus.ts';

/** The tag of a number whose notes were compared with the print bar by bar: without it none is approved (ft_1_59 rule 7). */
export const PRINT_CHECKED_TAG = 'print-checked';

/** Up to these points a study stands at the first of its two places in the list (ft_1_59 rule 6). */
const EASY_POINTS = 12;

export interface GameNumberContext {
  levels: readonly LevelDefinition[];
  styles: StyleList;
}

export type GameNumber =
  /** `check` is the number, written as `abc`, compiled and linted; `broken` counts the printed steps the fit to the keys tore into leaps; `left` says what the game's ABC could not hold. */
  | { ok: true; fit: { octaves: number; folded: number }; broken: number; abc: string; check: PieceCheck; left: string[] }
  /** The first step that failed; `fit` is null when it was not read. */
  | { ok: false; refusal: 'read' | 'write'; reasons: string[]; fit: { octaves: number; folded: number } | null };

/**
 * The level a book number is linted at: the game's last level, with nothing held back the game can play at all. A book
 * has its own fingers (`corpusLevels`), its own length and as many voices as the game draws; the range stays the 61 keys,
 * as the number is fitted to them first.
 */
export function noLimitsLevel(levels: readonly LevelDefinition[]): LevelDefinition {
  const last = corpusLevels(levels).reduce((a, b) => (b.level > a.level ? b : a));
  return { ...last, range: { low: 36, high: 96 }, bars: { min: 1, max: 10_000 }, maxLeapSteps: 1_000 };
}

/** The number with what its meta says of the way through it: the printed repeats (`repeats`), then the *Fine* of a D.C. al Fine (`fine`), or of a D.S. al Fine with the bar of its sign (`segno`). */
function asPrinted(chart: Chart, { repeats, fine, segno }: Readonly<Record<string, unknown>>): PrintedRepeats {
  const ends = typeof fine === 'number' ? fine : undefined, back = typeof segno === 'number' ? segno : undefined;
  const repeated: PrintedRepeats = typeof repeats !== 'string' ? { ok: true, chart } : prefixed('repeats', withPrintedRepeats(chart, repeats, back === undefined ? ends : undefined));
  // where the signs stand inside bars, the Fine is in with them
  if (!repeated.ok || repeated.chart.roadMap || ends === undefined) return repeated;
  return prefixed('fine', withPrintedFine(repeated.chart, ends, back));
}

const prefixed = (what: string, made: PrintedRepeats): PrintedRepeats => (made.ok ? made : { ok: false, reason: `${what}: ${made.reason}` });

/** One corpus number as the game plays it: its printed repeats and *Fine* put back, fitted to the 61 keys, given a clef for every passage, written as the game's ABC, compiled and linted with no level limits. */
export function gameNumber(piece: CorpusPiece, ctx: GameNumberContext): GameNumber {
  const read = readCorpusPiece(piece, corpusLevels(ctx.levels));
  if (!read.chart || !read.meta) return { ok: false, refusal: 'read', reasons: read.errors.length > 0 ? read.errors.slice(0, 3) : ['no notes read'], fit: null };
  const repeated = asPrinted(read.chart, read.meta.generator.params ?? {});
  if (!repeated.ok) return { ok: false, refusal: 'read', reasons: [repeated.reason], fit: null };
  const { moves } = read.meta.generator.params ?? {};
  const named = typeof moves === 'string' ? namedMoves(repeated.chart, moves) : undefined;
  if (named && !named.ok) return { ok: false, refusal: 'read', reasons: [`moves: ${named.reason}`], fit: null };
  const { chart: fitted, broken, ...fit } = fitToKeyboard(repeated.chart, named?.moves);
  const written = chartToAbc(withReadableClefs(fitted));
  if (!written.ok) return { ok: false, refusal: 'write', reasons: [`not written as the game's ABC: ${written.reason}`], fit };
  const level = noLimitsLevel(ctx.levels), { meta: printed } = read;
  const meta = JSON.stringify({ ...printed, level: level.level, hands: written.hands, difficulty: undefined });
  const check = checkPiece({ folder: piece.folder, abc: written.abc, meta, levels: [level], styles: ctx.styles });
  return { ok: true, fit, broken, abc: written.abc, check, left: written.warnings };
}

/** The meta the game shows a number by: the lowest level whose notes and page hold it, and its place by how hard it is (rule 6). */
export function placedMeta(piece: CorpusPiece, number: Extract<GameNumber, { ok: true }>, ctx: GameNumberContext): PieceMeta | null {
  const { meta, chart } = number.check.compiled;
  if (!meta || !chart) return null;
  const levels = corpusLevels(ctx.levels);
  const last = Math.max(...levels.map((l) => l.level));
  const fits = checkPiece({ folder: piece.folder, abc: number.abc, meta: JSON.stringify(meta), levels, styles: ctx.styles }).fitsLevels;
  return { ...meta, level: Math.min(last, ...fits), unlockLevel: meta.unlockLevel ?? (difficultyOf(chart).points <= EASY_POINTS ? 5 : 6) };
}

/** The numbers of the corpus a reviewer approved, by their meta files alone: only these are compiled for the game. */
export function approvedNumbers(corpusDir: string): CorpusPiece[] {
  return listCorpus(corpusDir).filter((piece) => {
    const path = join(piece.dir, piece.folder, 'piece.meta.json');
    if (!existsSync(path)) return false;
    try {
      return (JSON.parse(readFileSync(path, 'utf-8')) as { status?: unknown }).status === 'approved';
    } catch {
      // a file that is no JSON is the corpus test's to report
      return false;
    }
  });
}
