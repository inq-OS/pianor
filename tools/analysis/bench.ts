/**
 * The bench (core_08 rule 16, program-difficulty sections 2 and 5.4): how well the estimator orders a labelled set whose
 * label is a place in an order (a teaching book's page order, a composer's numbering) or a grade. For each book, each half
 * of a book and, when one order runs through the books, every stretch from the first book, it prints how often the later
 * of two pieces also scores higher (pairwise accuracy) and the rank correlation, for the score, the note count, the bar
 * count, every dimension and every bar feature; then the pieces that land far from where their label puts them, each
 * with the dimension that differs from its neighbours'. It fits nothing that is kept and writes nothing: `bench-cli.ts`
 * is the command.
 */
import { extname, join } from 'node:path';
import type { Chart } from '../../src/core/chart';
import { DEFAULT_BPM } from '../../src/core/import/musicxml';
import { DIFFICULTY_WEIGHTS, DIMENSIONS, difficultyOf, type BarFeatures, type Difficulty, type Dimension, type DimensionParts } from '../../src/core/difficulty';
import { spearman } from './fitting';
import { atPrintedTempo, readScore, type Manifest, type ReadResult } from './labelledSet';
import { fitFeaturesOf } from './fitFeatures';
import { pitchEntropy } from './pitchEntropy';

/** One labelled piece, scored. */
export interface BenchItem {
  id: string;
  /** The book it is compared inside. */
  book: string;
  /** The piece, when several items are one piece under several graders (each a book). */
  piece?: string;
  label: number;
  /** Every measure the bench compares with the label, by name (`measuresOf`). */
  measures: Record<string, number>;
  parts: DimensionParts;
  /** What the fit on page order sees of the piece (`fitFeatures.ts`): today's weights over it give the score. */
  fit: number[];
  /** What the score reader simplified (MusicXML): a hint that an outlier may be a misread score. */
  warnings: number;
  /** The tempo the scorer used, quarter notes a minute: the printed one where the set gives it, else the one the file opens at. */
  bpm: number;
  /** The score names no tempo, so its speed says nothing: in a book it ran at `ASSUMED_BPM`. */
  tempoAssumed: boolean;
}

/** What the order of a set is read from: all a stretch, a row and the check of candidate weights need. */
export type OrderedItem = Pick<BenchItem, 'id' | 'book' | 'piece' | 'label' | 'measures'>;

const BAR_FEATURES = Object.keys(DIFFICULTY_WEIGHTS.bar) as (keyof typeof DIFFICULTY_WEIGHTS.bar & keyof BarFeatures)[];

/**
 * The measures of a scored piece: `score`, `notes` (keys pressed), `bars`, each dimension's part (`part.<dimension>`)
 * and each bar feature's mean over the bars, weighted by their presses as the score's own mean is (`bar.<feature>`).
 */
export function measuresOf(d: Difficulty): Record<string, number> {
  const presses = d.bars.reduce((sum, b) => sum + b.features.presses, 0);
  const out: Record<string, number> = { score: d.score, notes: presses, bars: d.piece.bars };
  for (const dim of DIMENSIONS) out[`part.${dim}`] = d.parts[dim];
  for (const f of BAR_FEATURES) out[`bar.${f}`] = presses > 0 ? d.bars.reduce((sum, b) => sum + b.features[f] * b.features.presses, 0) / presses : 0;
  out['piece.range'] = d.piece.range;
  out['piece.keySignature'] = d.piece.keySignature;
  return out;
}

/**
 * How often, over pairs with different labels at least `minGap` apart, the higher label also has the higher value: a tie
 * in the value counts half, 0.5 is a coin. `NaN` when there is no pair.
 */
export function pairwiseAccuracy(labels: readonly number[], values: readonly number[], minGap = Number.MIN_VALUE): { accuracy: number; pairs: number } {
  let right = 0;
  let pairs = 0;
  for (let i = 0; i < labels.length; i++) {
    for (let j = i + 1; j < labels.length; j++) {
      const gap = labels[j]! - labels[i]!;
      if (Math.abs(gap) < minGap || gap === 0) continue;
      pairs++;
      const diff = (values[j]! - values[i]!) * Math.sign(gap);
      right += diff > 0 ? 1 : diff === 0 ? 0.5 : 0;
    }
  }
  return { accuracy: pairs > 0 ? right / pairs : Number.NaN, pairs };
}

/** One stretch of the set and how each measure orders it. */
export interface BenchRow {
  name: string;
  items: number;
  /** Pairs compared (pairs with one label left out). */
  pairs: number;
  /** `rho` is `NaN` where books with scales of their own are pooled. */
  measures: Record<string, { accuracy: number; rho: number }>;
}

/** Books in the order of their first label. */
function booksOf(items: readonly OrderedItem[]): string[] {
  const first = new Map<string, number>();
  for (const it of items) first.set(it.book, Math.min(first.get(it.book) ?? Infinity, it.label));
  return [...first.keys()].sort((a, b) => first.get(a)! - first.get(b)! || a.localeCompare(b));
}

const byLabel = <T extends OrderedItem>(items: readonly T[]) => [...items].sort((a, b) => a.label - b.label || a.id.localeCompare(b.id));

function row(name: string, groups: readonly (readonly OrderedItem[])[], pooled: boolean): BenchRow {
  const names = Object.keys(groups.find((g) => g.length > 0)?.[0]?.measures ?? {});
  const measures: BenchRow['measures'] = {};
  let pairs = 0;
  for (const m of names) {
    let right = 0;
    let count = 0;
    for (const g of groups) {
      const r = pairwiseAccuracy(g.map((it) => it.label), g.map((it) => it.measures[m]!));
      if (r.pairs > 0) right += r.accuracy * r.pairs;
      count += r.pairs;
    }
    pairs = count;
    const all = groups.flat();
    measures[m] = { accuracy: count > 0 ? right / count : Number.NaN, rho: pooled ? Number.NaN : spearman(all.map((it) => it.label), all.map((it) => it.measures[m]!)) };
  }
  return { name, items: groups.reduce((n, g) => n + g.length, 0), pairs, measures };
}

/** A part of the set whose order is looked at by itself: pairs are made only inside one of its groups. */
export interface Stretch {
  name: string;
  groups: readonly (readonly OrderedItem[])[];
  /** Its groups are books with scales of their own. */
  pooled: boolean;
}

/**
 * The stretches of a set: each book whole and in halves (by label); then, when one order runs across the books, from the
 * first book to each later one, else every book pooled, pairs only inside one book. With one
 * book the first is the whole set, with several the last.
 */
export function stretchesOf(items: readonly OrderedItem[], options: { acrossBooks: boolean }): Stretch[] {
  const books = booksOf(items);
  const out: Stretch[] = [];
  for (const book of books) {
    const inBook = byLabel(items.filter((it) => it.book === book));
    const half = Math.ceil(inBook.length / 2);
    const part = (name: string, group: readonly OrderedItem[]): Stretch => ({ name, groups: [group], pooled: false });
    out.push(part(book, inBook), part(`${book}, first half`, inBook.slice(0, half)), part(`${book}, second half`, inBook.slice(half)));
  }
  if (books.length > 1 && options.acrossBooks) {
    for (let k = 1; k < books.length; k++) out.push({ name: `${books[0]} to ${books[k]}`, groups: [items.filter((it) => books.slice(0, k + 1).includes(it.book))], pooled: false });
  } else if (books.length > 1) out.push({ name: 'every book', groups: books.map((b) => items.filter((it) => it.book === b)), pooled: true });
  return out;
}

/** The rows of the bench: every stretch of the set and how each measure orders it. */
export function benchRows(items: readonly OrderedItem[], options: { acrossBooks: boolean }): BenchRow[] {
  return stretchesOf(items, options).map((s) => row(s.name, s.groups, s.pooled));
}

const median = (xs: readonly number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length === 0 ? Number.NaN : s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** A robust straight line of score over label (Theil and Sen: the median of the slopes of every pair). */
function robustLine(items: readonly BenchItem[]): (label: number) => number {
  const slopes: number[] = [];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) if (items[j]!.label !== items[i]!.label) slopes.push((items[j]!.measures.score! - items[i]!.measures.score!) / (items[j]!.label - items[i]!.label));
  const slope = slopes.length > 0 ? median(slopes) : 0;
  const intercept = median(items.map((it) => it.measures.score! - slope * it.label));
  return (label) => intercept + slope * label;
}

/** A piece far from where its label puts it. */
export interface Outlier {
  id: string;
  book: string;
  label: number;
  score: number;
  /** The score the robust line through its book (or the whole order) expects at its label. */
  expected: number;
  /** Its distance from the line in robust deviations (1.4826 median absolute deviations); above 0 it scores harder. */
  deviations: number;
  /** The dimension whose part differs most from its neighbours' median, in the direction it is off. */
  dimension: Dimension;
  /** That part minus the neighbours' median. */
  by: number;
  warnings: number;
}

/** Neighbours on each side, by label, that an outlier's dimensions are compared with. */
const NEIGHBOURS = 3;

/**
 * Every piece at least `cutoff` robust deviations from the line its book draws (the whole set's line when one order runs
 * across the books), the farthest first; AX-3 provisional: 2.5 deviations, three neighbours a side.
 */
export function outliers(items: readonly BenchItem[], options: { acrossBooks: boolean; cutoff: number }): Outlier[] {
  const fitGroups = options.acrossBooks ? [byLabel(items)] : booksOf(items).map((b) => byLabel(items.filter((it) => it.book === b)));
  const found: Outlier[] = [];
  for (const group of fitGroups) {
    if (group.length < 4) continue;
    const line = robustLine(group);
    const residuals = group.map((it) => it.measures.score! - line(it.label));
    const centre = median(residuals);
    const mad = 1.4826 * median(residuals.map((r) => Math.abs(r - centre)));
    // more than half the pieces on the line: their mean absolute deviation (scaled to match a normal spread) instead
    const spread = mad > 0 ? mad : 1.2533 * (residuals.reduce((sum, r) => sum + Math.abs(r - centre), 0) / residuals.length);
    if (!(spread > 0)) continue; // every piece on the line: none is off it
    group.forEach((it, i) => {
      const deviations = residuals[i]! / spread;
      if (Math.abs(deviations) < options.cutoff) return;
      const near = [...group.slice(Math.max(0, i - NEIGHBOURS), i), ...group.slice(i + 1, i + 1 + NEIGHBOURS)];
      const sign = Math.sign(deviations);
      const diffs = DIMENSIONS.map((d) => ({ d, by: it.parts[d] - median(near.map((o) => o.parts[d])) }));
      const top = diffs.reduce((best, x) => (x.by * sign > best.by * sign ? x : best));
      found.push({ id: it.id, book: it.book, label: it.label, score: it.measures.score!, expected: line(it.label), deviations, dimension: top.d, by: top.by, warnings: it.warnings });
    });
  }
  return found.sort((a, b) => Math.abs(b.deviations) - Math.abs(a.deviations));
}

/**
 * AX-3 provisional: the tempo a book's piece is scored at when its score names none, the one the typed pieces of the corpus
 * take then (core_08 rule 19). One tempo for all of them, or a book typed up to a number and read from files after it would
 * grow faster there by nothing in the music.
 */
export const ASSUMED_BPM = 80;

/**
 * Whether the tempo is only the score reader's or a notation program's own default: a reader gives a file that names none
 * `DEFAULT_BPM`, and programs write the same number into a file nobody set it in.
 */
export function tempoIsAssumed(path: string, chart: Chart): boolean {
  return extname(path) !== '' && extname(path) !== '.abc' && chart.tempoMap.length === 1 && chart.tempoMap[0]!.bpm === DEFAULT_BPM;
}

type Scored = Omit<BenchItem, 'id' | 'book' | 'piece' | 'label'>;

/** The files of one item scored as its hardest movement, or why they cannot be read. */
function scoreFiles({ files, bpm, book }: Manifest['items'][number], read: (file: string) => ReadResult, { peak, weights }: { peak?: number; weights?: readonly number[] }): Scored | { reason: string } {
  let tempoAssumed = false;
  const movements: { d: Difficulty; chart: Chart; warnings: number }[] = [];
  const reasons = new Set<string>();
  for (const f of files) {
    const result = read(f);
    if (!result.ok) {
      reasons.add(result.reason);
      continue;
    }
    let chart = atPrintedTempo(result.chart, bpm);
    if (bpm === undefined && tempoIsAssumed(f, chart)) {
      tempoAssumed = true;
      // a set of grades is scored as the game scores it: its points are fitted, not only their order (several graders: only the order, so as a book)
      if (book !== undefined) chart = { ...chart, tempoMap: [{ ...chart.tempoMap[0]!, bpm: ASSUMED_BPM }] };
    }
    movements.push({ d: difficultyOf(chart), chart, warnings: result.warnings?.length ?? 0 });
  }
  if (reasons.size > 0) return { reason: [...reasons].join('; ') };
  const scoreOf = (d: Difficulty) => (weights ? fitFeaturesOf(d, peak, weights).reduce((sum, v, i) => sum + v * weights[i]!, 0) : d.score);
  const hardest = movements.map((m) => ({ ...m, by: scoreOf(m.d) })).reduce((a, b) => (b.by > a.by ? b : a));
  return {
    measures: { ...measuresOf(hardest.d), 'piece.pitchEntropy': pitchEntropy(hardest.chart) },
    fit: fitFeaturesOf(hardest.d, peak, weights),
    parts: hardest.d.parts,
    warnings: movements.reduce((n, m) => n + m.warnings, 0),
    bpm: bpm ?? movements[0]!.chart.tempoMap[0]?.bpm ?? 0,
    tempoAssumed,
  };
}

/**
 * Score every item of a manifest; a work in movements is its hardest movement by score (by `weights` over the fit's
 * features, one for each of `FIT_FEATURES`, where they are given). A book's piece whose file names no tempo is scored at
 * `ASSUMED_BPM`, one under several graders too; an item that gives its printed tempo (`bpm`) is scored at that. Items whose book is not given are one book named after the set; a file that cannot be read is listed with why.
 */
export function benchItems(manifest: Manifest, baseDir: string, read: (path: string) => ReadResult = readScore, options: { peak?: number; weights?: readonly number[] } = {}): { items: BenchItem[]; skipped: { id: string; reason: string }[] } {
  const items: BenchItem[] = [];
  const skipped: { id: string; reason: string }[] = [];
  /** A piece under several graders is read and scored once. */
  const known = new Map<string, Scored | { reason: string }>();
  for (const it of manifest.items) {
    const key = JSON.stringify([it.book === undefined, it.files, it.bpm]);
    const scored = known.get(key) ?? scoreFiles(it, (f) => read(join(baseDir, f)), options);
    known.set(key, scored);
    if ('reason' in scored) skipped.push({ id: it.id, reason: scored.reason });
    else items.push({ id: it.id, book: it.book ?? manifest.name, ...(it.piece === undefined ? {} : { piece: it.piece }), label: it.label, ...scored });
  }
  return { items, skipped };
}

/**
 * What the set's reading assumed, for a reader of the report (program-difficulty 2.1): how many pieces name no
 * tempo and ran at an assumed one, and the pieces that look like doubles
 * (the same bars, keys pressed and score as another piece of the set).
 */
export function setNotes(items: readonly BenchItem[]): string[] {
  const lines: string[] = [];
  const assumed = items.filter((i) => i.tempoAssumed);
  lines.push(`Tempo: ${assumed.length} of ${items.length} pieces name none${assumed.length > 0 ? ` and ran at ${[...new Set(assumed.map((i) => i.bpm))].join(' or ')}; speed is trusted only on the others` : ''}.`);
  const seen = new Map<string, string>();
  const pieceOf = new Map(items.map((i) => [i.id, i.piece]));
  for (const i of items) {
    const key = `${i.measures['bars']}|${i.measures['notes']}|${i.measures['score']}`;
    const first = seen.get(key);
    if (first !== undefined && i.piece !== undefined && pieceOf.get(first) === i.piece) continue; // one piece under two graders
    if (first !== undefined) lines.push(`Double? ${i.id} has the bars, keys and score of ${first}`);
    else seen.set(key, i.id);
  }
  return lines;
}

const fmt = (x: number) => (Number.isNaN(x) ? '   -' : x.toFixed(2).padStart(5));

function table(title: string, rows: readonly BenchRow[], pick: (m: { accuracy: number; rho: number }) => number): string[] {
  const names = Object.keys(rows[0]?.measures ?? {});
  const width = Math.max(...names.map((n) => n.length), 8);
  const lines = [title, `${''.padEnd(width)}  ${rows.map((r, i) => `[${i + 1}]`.padStart(5)).join(' ')}`];
  for (const n of names) lines.push(`${n.padEnd(width)}  ${rows.map((r) => fmt(pick(r.measures[n]!))).join(' ')}`);
  return lines;
}

/** The report the command prints. */
export function benchReport(name: string, rows: readonly BenchRow[], found: readonly Outlier[], skipped: readonly { id: string; reason: string }[], limit = 15): string[] {
  const lines = [`Bench: ${name}`, ''];
  lines.push('Stretches:', ...rows.map((r, i) => `  [${i + 1}] ${r.name}: ${r.items} pieces, ${r.pairs} pairs`), '');
  lines.push(...table('pairwise accuracy (0.50 is a coin; ties count half)', rows, (m) => m.accuracy), '');
  lines.push(...table('rank correlation with the label (- where books with scales of their own are pooled)', rows, (m) => m.rho), '');
  if (found.length === 0) lines.push('Outliers: none.');
  else {
    lines.push(`Outliers: ${found.length}, the farthest ${Math.min(limit, found.length)}; for each, ask which it is: a feature the scorer lacks, a wrong or disputed label, or a misread score.`);
    for (const o of found.slice(0, limit)) {
      lines.push(
        `  ${o.id} (book ${o.book}, label ${o.label}): score ${o.score.toFixed(1)}, expected ${o.expected.toFixed(1)}, ${o.deviations > 0 ? '+' : ''}${o.deviations.toFixed(1)} deviations; ${o.dimension} ${o.by > 0 ? '+' : ''}${o.by.toFixed(1)} against its neighbours${o.warnings > 0 ? `; the reader simplified ${o.warnings} thing(s)` : ''}`,
      );
    }
  }
  if (skipped.length > 0) lines.push('', `Not read (${skipped.length}):`, ...skipped.map((s) => `  ${s.id}: ${s.reason}`));
  lines.push('', 'Fitted nothing, nothing written.');
  return lines;
}
