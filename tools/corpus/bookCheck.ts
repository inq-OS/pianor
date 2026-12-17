/**
 * The books checked as the game plays them (ft_1_59 slice 1): every corpus number fitted to the 61 keys
 * (`fitToKeyboard`), written as the game's ABC and compiled back, linted with no level limits, played through by the
 * auto-player whole and hand by hand in Wait and Tempo mode, the likely ways of playing right and the Tempo judge's
 * timing included, and profiled. The verdicts make the book index (`content/corpus/books.index.json`) and the one-page
 * report (`book-check-cli.ts`).
 */
import { readFileSync } from 'node:fs';
import type { Chart, LevelDefinition } from '../../src/core/chart/index.ts';
import { difficultyOf, profileOf } from '../../src/core/difficulty/index.ts';
import type { Ladder } from '../../src/core/concepts/index.ts';
import { fitToKeyboard } from '../../src/core/import/keyboardFit.ts';
import { chartToAbc } from '../../src/core/import/toAbc.ts';
import { checkPiece } from '../../src/core/piece/check.ts';
import { handsOf, oneHand } from '../../src/core/learn/plan.ts';
import { humanRuns } from '../../src/core/autoplay/human.ts';
import { sweep, type SweepFinding } from '../../src/core/autoplay/sweep.ts';
import { timingTruthRun } from '../../src/core/autoplay/timingTruth.ts';
import type { StyleList } from '../../src/core/properties/styles.ts';
import { corpusLevels, readCorpusPiece, type CorpusPiece } from './corpus.ts';

export const BOOK_INDEX_FILE = 'books.index.json';
export const BOOK_INDEX_SCHEMA_VERSION = 1;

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
  /** How the number was fitted to the 61 keys: whole octaves moved, or notes folded one by one. */
  fit: { octaves: number; folded: number };
  /** The linter's warnings with no level limits, by rule: for a reviewer, never a refusal. */
  warnings: Record<string, number>;
  /** The profile of the number as the game plays it (after the fit); null when it never got that far. */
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

/**
 * The level a book number is linted at: the game's last level, with nothing held back the game can play at all. A book
 * has its own fingers (`corpusLevels`), its own length and as many voices as the game draws; the range stays the 61 keys,
 * as the number is fitted to them first.
 */
export function noLimitsLevel(levels: readonly LevelDefinition[]): LevelDefinition {
  const last = corpusLevels(levels).reduce((a, b) => (b.level > a.level ? b : a));
  return { ...last, range: { low: 36, high: 96 }, bars: { min: 1, max: 10_000 }, maxLeapSteps: 1_000 };
}

/** One corpus number through every check of slice 1. */
export function checkBookNumber(piece: CorpusPiece, ctx: BookCheckContext): BookNumber {
  const read = readCorpusPiece(piece, corpusLevels(ctx.levels));
  const params = (read.meta?.generator as { params?: { number?: unknown } } | undefined)?.params;
  const base = { id: piece.folder, book: piece.book, number: typeof params?.number === 'number' ? params.number : null, fit: { octaves: 0, folded: 0 }, warnings: {}, profile: null };
  const refuse = (refusal: RefusalKind, reasons: string[], more: Partial<BookNumber> = {}): BookNumber => ({ ...base, ...more, verdict: 'refused', refusal, reasons });
  if (!read.chart || !read.meta) return refuse('read', read.errors.length > 0 ? read.errors.slice(0, 3) : ['no notes read']);

  const fitted = fitToKeyboard(read.chart);
  const fit = { octaves: fitted.octaves, folded: fitted.folded };
  const written = chartToAbc(fitted.chart);
  if (!written.ok) return refuse('write', [`not written as the game's ABC: ${written.reason}`], { fit });
  const level = noLimitsLevel(ctx.levels);
  const meta = JSON.stringify({ ...read.meta, level: level.level, hands: written.hands, difficulty: undefined });
  const check = checkPiece({ folder: piece.folder, abc: written.abc, meta, levels: [level], styles: ctx.styles });
  const chart = check.compiled.chart;
  const warnings: Record<string, number> = {};
  for (const d of check.diagnostics) if (d.severity === 'warning') warnings[d.rule ?? 'other'] = (warnings[d.rule ?? 'other'] ?? 0) + 1;
  if (!chart) return refuse('write', [`the written ABC does not compile: ${firstErrors(check.diagnostics)}`], { fit, warnings });
  const profile = profileFor(chart, ctx.ladders);
  const errors = check.diagnostics.filter((d) => d.severity === 'error');
  if (errors.length > 0) return refuse('lint', errorLines(errors), { fit, warnings, profile });

  const findings = playFindings(piece.folder, chart, ctx);
  if (findings.length > 0) return refuse('play', findingLines(findings), { fit, warnings, profile });
  return { ...base, fit, warnings, profile, verdict: 'plays', reasons: [] };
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
