/**
 * The books checked as the game plays them (ft_1_59 slice 1): every corpus number made the game's own
 * (`gameNumber`: its repeats, the 61 keys, the game's ABC, linted with no level limits), played through by the
 * auto-player whole and hand by hand in Wait and Tempo mode, the likely ways of playing right and the Tempo judge's
 * timing included, and profiled. The verdicts make the book index (`content/corpus/books.index.json`) and the one-page
 * report (`book-check-cli.ts`).
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Chart, LevelDefinition } from '../../src/core/chart/index.ts';
import { difficultyOf, profileOf } from '../../src/core/difficulty/index.ts';
import type { Ladder } from '../../src/core/concepts/index.ts';
import { handsOf, oneHand } from '../../src/core/learn/plan.ts';
import { humanRuns } from '../../src/core/autoplay/human.ts';
import { sweep, type SweepFinding } from '../../src/core/autoplay/sweep.ts';
import { timingTruthRun } from '../../src/core/autoplay/timingTruth.ts';
import type { StyleList } from '../../src/core/properties/styles.ts';
import { corpusLevels, readCorpusPiece, type CorpusPiece } from './corpus.ts';
import { PRINT_CHECKED_TAG, gameNumber, type GameNumberContext } from './gameNumber.ts';

/** A printed step that became a leap where a passage was moved onto the 61 keys (ft_1_59 rule 2). */
export const TORN_STEP = 'torn-step';
/** The printed grace notes the game's notation could not hold where they stand (core_09.AC125), told beside the linter's warnings. */
export const LOST_GRACE = 'lost-grace';
export const BOOK_INDEX_FILE = 'books.index.json';
export const BOOK_INDEX_SCHEMA_VERSION = 2;

/** Why a number stays out of the game (ft_1_59 rule 3): the first check it failed. */
export type RefusalKind = 'read' | 'write' | 'lint' | 'play';

export interface BookNumber {
  /** The number's folder, which is its id. */
  id: string;
  book: string;
  /** Its number in the book (the meta's `generator.params.number`), or null for a piece that names none. */
  number: number | null;
  verdict: 'plays' | 'refused';
  /** What failed, one line each, most telling first; empty when it plays. */
  reasons: string[];
  refusal?: RefusalKind;
  /** How the number was fitted to the 61 keys: whole octaves moved, or notes moved with their passage. */
  fit: { octaves: number; folded: number };
  /** The linter's warnings with no level limits, by rule, the steps the fit to the keys tore (`TORN_STEP`) and the grace notes left out (`LOST_GRACE`): for a reviewer, never a refusal. */
  warnings: Record<string, number>;
  /** A short hash of the number as the game's ABC, so a change of its notes or repeats since the check shows; null when it was not written. */
  notes: string | null;
  /** The profile of the number as the game holds it (after the fit), every printed bar once; null when it never got that far. */
  profile: { demand: Record<string, number>; score: number; points: number; halfStars: number } | null;
}

export interface BookIndex {
  schemaVersion: typeof BOOK_INDEX_SCHEMA_VERSION;
  numbers: BookNumber[];
}

export interface BookCheckContext {
  levels: readonly LevelDefinition[];
  ladders: readonly Ladder[];
  styles: StyleList;
  /** Auto-player runs per grade and mode (1 is enough to find a fault: the first run plays the grade's own numbers). */
  runs: number;
  seed: number;
}

/** One corpus number through every check of slice 1. */
export function checkBookNumber(piece: CorpusPiece, ctx: BookCheckContext): BookNumber {
  const made = gameNumber(piece, ctx);
  const base = { id: piece.folder, book: piece.book, number: numberOf(piece), fit: { octaves: 0, folded: 0 }, warnings: {}, notes: made.ok ? notesHash(made.abc) : null, profile: null };
  const refuse = (refusal: RefusalKind, reasons: string[], more: Partial<BookNumber> = {}): BookNumber => ({ ...base, ...more, verdict: 'refused', refusal, reasons });
  if (!made.ok) return refuse(made.refusal, made.reasons, made.fit ? { fit: made.fit } : {});
  const { fit, check } = made;
  const chart = check.compiled.chart;
  const lost = made.left.filter((w) => w.includes('a grace note')).length;
  const warnings: Record<string, number> = { ...(made.broken > 0 ? { [TORN_STEP]: made.broken } : {}), ...(lost > 0 ? { [LOST_GRACE]: lost } : {}) };
  for (const d of check.diagnostics) if (d.severity === 'warning') warnings[d.rule ?? 'other'] = (warnings[d.rule ?? 'other'] ?? 0) + 1;
  if (!chart) return refuse('write', [`the written ABC does not compile: ${firstErrors(check.diagnostics)}`], { fit, warnings });
  const profile = profileFor(chart, ctx.ladders);
  const errors = check.diagnostics.filter((d) => d.severity === 'error');
  if (errors.length > 0) return refuse('lint', errorLines(errors), { fit, warnings, profile });

  const findings = playFindings(piece.folder, chart, ctx);
  if (findings.length > 0) return refuse('play', findingLines(findings), { fit, warnings, profile });
  return { ...base, fit, warnings, profile, verdict: 'plays', reasons: [] };
}

/** In the letters g to v, a letter for each hex digit, so the privacy check never takes one for a commit. */
const notesHash = (abc: string): string => [...createHash('sha256').update(abc).digest('hex').slice(0, 12)].map((d) => (parseInt(d, 16) + 16).toString(32)).join('');

/** Why an approved number may not be in the game (ft_1_59 rule 7); empty when it may. `index` is what the check of the books last said. */
export function approvalProblems(piece: CorpusPiece, index: BookIndex, ctx: GameNumberContext): string[] {
  const { meta } = readCorpusPiece(piece, corpusLevels(ctx.levels)), checked = index.numbers.find((n) => n.id === piece.folder), made = gameNumber(piece, ctx);
  return [
    ...(meta?.tags.includes(PRINT_CHECKED_TAG) ? [] : [`not tagged ${PRINT_CHECKED_TAG}: its notes were not compared with the print`]),
    ...(checked?.verdict === 'plays' ? [] : ['refused by the check of the books']),
    ...(made.ok && checked?.notes === notesHash(made.abc) ? [] : ['changed since the check of the books: run `npm run books:check`']),
  ];
}

/** The number a piece's meta file says it is in its book, read or not. */
function numberOf(piece: CorpusPiece): number | null {
  try {
    const { generator } = JSON.parse(readFileSync(join(piece.dir, piece.folder, 'piece.meta.json'), 'utf-8')) as { generator?: { params?: { number?: unknown } } };
    return typeof generator?.params?.number === 'number' ? generator.params.number : null;
  } catch {
    return null;
  }
}

function profileFor(chart: Chart, ladders: readonly Ladder[]): BookNumber['profile'] {
  const p = profileOf(chart, ladders);
  return { demand: { ...p.demand }, score: round(p.score), points: p.points, halfStars: difficultyOf(chart).scale };
}

/** The auto-player on the whole number and each hand alone, both modes, the likely ways of playing right, and timing truth on the whole. */
export function playFindings(id: string, chart: Chart, ctx: Pick<BookCheckContext, 'runs' | 'seed'>): SweepFinding[] {
  const charts = [{ id, chart }];
  if (handsOf(chart).length === 2) for (const hand of ['RH', 'LH'] as const) charts.push({ id: `${id} ${hand} alone`, chart: oneHand(chart, hand).chart });
  // the grade order over all pieces (piece '*') says nothing of one number played once a grade
  const found = sweep(charts, { runs: ctx.runs, seed: ctx.seed, order: false }).findings.filter((f) => f.piece !== '*');
  found.push(...charts.flatMap((c) => humanRuns(c.id, c.chart)));
  found.push(...timingTruthRun(id, chart).findings);
  return found;
}

const round = (x: number) => Math.round(x * 1000) / 1000;

function firstErrors(diagnostics: readonly { severity: string; message: string }[]): string {
  return diagnostics.filter((d) => d.severity === 'error').map((d) => d.message).slice(0, 2).join('; ');
}

/** Errors grouped by rule, the commonest first: "fingering (3): bar 7, beat 1: fingers 4 and 1 cannot play B5 and D6 together". */
function errorLines(errors: readonly { rule?: string; message: string }[]): string[] {
  const byRule = new Map<string, string[]>();
  for (const e of errors) byRule.set(e.rule ?? 'compile', [...(byRule.get(e.rule ?? 'compile') ?? []), e.message]);
  return [...byRule].sort((a, b) => b[1].length - a[1].length).map(([rule, messages]) => `${rule} (${messages.length}): ${messages[0]}`);
}

export function findingLines(findings: readonly SweepFinding[]): string[] {
  return findings.slice(0, 5).map((f) => `${f.kind} in ${f.piece} (${f.mode})${f.bar === null ? '' : `, bar ${f.bar}`}: ${f.detail}`);
}

/** The index as written: numbers by book, then by number in the book, then by id. */
export function bookIndex(numbers: readonly BookNumber[]): BookIndex {
  const sorted = [...numbers].sort((a, b) => a.book.localeCompare(b.book) || (a.number ?? Infinity) - (b.number ?? Infinity) || a.id.localeCompare(b.id));
  return { schemaVersion: BOOK_INDEX_SCHEMA_VERSION, numbers: sorted };
}

/** The index read back; a file of another schema version is refused (a bump brings its migration). */
export function readBookIndex(path: string): BookIndex {
  const json = JSON.parse(readFileSync(path, 'utf-8')) as Partial<BookIndex>;
  if (json.schemaVersion !== BOOK_INDEX_SCHEMA_VERSION || !Array.isArray(json.numbers)) throw new Error(`${path}: not a book index of schema version ${BOOK_INDEX_SCHEMA_VERSION}`);
  return json as BookIndex;
}

/** The one-page report (ft_1_59 slice 1): per book how many numbers play and judge right, then why the others do not. */
export function bookReport(index: BookIndex): string {
  const books = [...new Set(index.numbers.map((n) => n.book))];
  const median = (xs: number[]) => {
    const s = [...xs].sort((a, b) => a - b);
    return s.length === 0 ? NaN : s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
  };
  const span = (xs: number[]) => (xs.length === 0 ? '-' : `${Math.min(...xs)} / ${median(xs)} / ${Math.max(...xs)}`);
  const plays = index.numbers.filter((n) => n.verdict === 'plays').length;
  const lines = [
    '# The books checked as the game plays them',
    '',
    `${plays} of ${index.numbers.length} numbers play and judge right: fitted to the 61 keys, written as the game's ABC, linted with no level limits, and played to the end by the auto-player whole and hand by hand in Wait and Tempo mode, every likely way of playing right judged right.`,
    '',
    '| book | numbers | play | refused: read / write / lint / play | fitted by octaves / folded | half stars min / median / max |',
    '| --- | --- | --- | --- | --- | --- |',
    ...books.map((book) => {
      const ns = index.numbers.filter((n) => n.book === book);
      const by = (k: RefusalKind) => ns.filter((n) => n.refusal === k).length;
      const stars = ns.filter((n) => n.verdict === 'plays' && n.profile).map((n) => n.profile!.halfStars);
      return `| ${book} | ${ns.length} | ${ns.filter((n) => n.verdict === 'plays').length} | ${by('read')} / ${by('write')} / ${by('lint')} / ${by('play')} | ${ns.filter((n) => n.fit.octaves !== 0).length} / ${ns.filter((n) => n.fit.folded > 0).length} | ${span(stars)} |`;
    }),
    '',
  ];
  const refused = index.numbers.filter((n) => n.verdict === 'refused');
  if (refused.length > 0) {
    lines.push(`## Why ${refused.length} ${refused.length === 1 ? 'number does' : 'numbers do'} not play`, '');
    const causes = new Map<string, number>();
    for (const n of refused) {
      const cause = `${n.refusal}: ${(n.reasons[0] ?? '').replace(/ \(\d+\):.*$/, '').replace(/:.*$/, '')}`;
      causes.set(cause, (causes.get(cause) ?? 0) + 1);
    }
    lines.push(...[...causes].sort((a, b) => b[1] - a[1]).map(([cause, count]) => `- ${count} x ${cause}`), '');
    lines.push(...refused.map((n) => `- ${n.id}: ${n.reasons[0] ?? n.refusal}`), '');
  }
  return lines.join('\n');
}
