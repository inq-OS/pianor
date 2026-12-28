/**
 * A number of an old teaching book as the game holds it (ft_1_59 rule 2): the corpus keeps the print, and what the game
 * needs is made here, on the way in. The one road for the check of the books (`bookCheck.ts`) and the build
 * (`tools/vite-pieces.ts`), so the number a student gets is the one that was checked.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pickupTicks, type Chart, type LevelDefinition, type PieceMeta } from '../../src/core/chart/index.ts';
import { difficultyOf } from '../../src/core/difficulty/index.ts';
import { fitToKeyboard } from '../../src/core/import/keyboardFit.ts';
import { withPrintedFine, withPrintedRepeats, type PrintedRepeats } from '../../src/core/import/printedRepeats.ts';
import { chartToAbc } from '../../src/core/import/toAbc.ts';
import { checkPiece, type PieceCheck } from '../../src/core/piece/check.ts';
import type { StyleList } from '../../src/core/properties/styles.ts';
import { phrasesOf } from './openImport.ts';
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
  /** `check` is the number, written as `abc`, compiled and linted; `broken` counts the printed steps the fit to the keys tore into leaps; `left` says what the game's ABC could not hold; `scored` is what its difficulty is read from, every printed bar once. */
  | { ok: true; fit: { octaves: number; folded: number }; broken: number; abc: string; check: PieceCheck; left: string[]; scored: Chart | null }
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

/** What the meta says of the number's place in its book; a piece of `content/pieces` that is a book's number says it too. */
export function bookPlace(meta: Pick<PieceMeta, 'generator'>): { book: string; number: number; part: number } | null {
  const { book, number, part } = meta.generator.params ?? {};
  return typeof book === 'string' && typeof number === 'number' ? { book, number, part: typeof part === 'number' ? part : 1 } : null;
}

/** The number with what its meta says of the way through it: the printed repeats (`repeats`), then the *Fine* of a D.C. al Fine (`fine`). */
function asPrinted(chart: Chart, { repeats, fine }: Readonly<Record<string, unknown>>): PrintedRepeats {
  const repeated: PrintedRepeats = typeof repeats !== 'string' ? { ok: true, chart, writtenOut: false } : prefixed('repeats', withPrintedRepeats(chart, repeats));
  if (!repeated.ok || typeof fine !== 'number') return repeated;
  // a played-out number has other bars than its print, so the Fine's bar is not there to find
  return repeated.writtenOut ? { ok: false, reason: 'fine: its repeats stand inside a bar and are played out' } : prefixed('fine', withPrintedFine(repeated.chart, fine));
}

const prefixed = (what: string, made: PrintedRepeats): PrintedRepeats => (made.ok ? made : { ok: false, reason: `${what}: ${made.reason}` });

/** One corpus number as the game plays it: its printed repeats and *Fine* put back, fitted to the 61 keys, written as the game's ABC, compiled and linted with no level limits. */
export function gameNumber(piece: CorpusPiece, ctx: GameNumberContext): GameNumber {
  const read = readCorpusPiece(piece, corpusLevels(ctx.levels));
  if (!read.chart || !read.meta) return { ok: false, refusal: 'read', reasons: read.errors.length > 0 ? read.errors.slice(0, 3) : ['no notes read'], fit: null };
  const repeated = asPrinted(read.chart, read.meta.generator.params ?? {});
  if (!repeated.ok) return { ok: false, refusal: 'read', reasons: [repeated.reason], fit: null };
  const { chart: fitted, broken, ...fit } = fitToKeyboard(repeated.chart);
  const written = chartToAbc(fitted);
  if (!written.ok) return { ok: false, refusal: 'write', reasons: [`not written as the game's ABC: ${written.reason}`], fit };
  const level = noLimitsLevel(ctx.levels), { meta: printed } = read;
  const checked = (abc: string, phrases: PieceMeta['phrases']) =>
    checkPiece({ folder: piece.folder, abc, meta: JSON.stringify({ ...printed, level: level.level, hands: written.hands, phrases, difficulty: undefined }), levels: [level], styles: ctx.styles });
  const check = checked(written.abc, repeated.writtenOut ? phrasesOf(fitted.bars.length - (pickupTicks(fitted.bars, fitted.meterMap) > 0 ? 1 : 0)) : printed.phrases);
  // a repeat adds nothing to learn: a number whose repeats had to be played out scores as its print, beside those that have their signs
  const once = repeated.writtenOut ? chartToAbc(fitToKeyboard(read.chart).chart) : null;
  const scored = once?.ok ? checked(once.abc, printed.phrases).compiled.chart : check.compiled.chart;
  return { ok: true, fit, broken, abc: written.abc, check, left: written.warnings, scored };
}

/** The meta the game shows a number by: the lowest level whose notes and page hold it, and its place by how hard it is (rule 6). */
export function placedMeta(piece: CorpusPiece, number: Extract<GameNumber, { ok: true }>, ctx: GameNumberContext): PieceMeta | null {
  const { meta } = number.check.compiled;
  if (!meta || !number.scored) return null;
  const levels = corpusLevels(ctx.levels);
  const last = Math.max(...levels.map((l) => l.level));
  const fits = checkPiece({ folder: piece.folder, abc: number.abc, meta: JSON.stringify(meta), levels, styles: ctx.styles }).fitsLevels;
  return { ...meta, level: Math.min(last, ...fits), unlockLevel: meta.unlockLevel ?? (difficultyOf(number.scored).points <= EASY_POINTS ? 5 : 6) };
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
