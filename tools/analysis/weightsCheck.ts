/**
 * Candidate weights side by side (core_08 rule 18): several sets of `DIFFICULTY_WEIGHTS` on one labelled set, each
 * scored as the game would score it with them, so a change of weights is chosen on the books and only checked on a set
 * that may not be fitted on, where it must pass `pairedGate` (program-difficulty 4.4). Pure; `weights-check-cli.ts` is the command.
 */
import { z } from 'zod';
import { DIFFICULTY_WEIGHTS } from '../../src/core/difficulty';
import { benchRows, type BenchItem, type BenchRow } from './bench';
import { FIT_FEATURES, fitPrior } from './fitFeatures';
import { fitTail, targetPoints, type TailFit } from './gradeFit';
import type { Manifest } from './labelledSet';
import { pairedGate, type Verdict } from './pairedGate';

/**
 * Candidates by name: only what differs from today's weights, each of `FIT_FEATURES` by its name (`changes` is a factor on
 * today's meter, key and tempo weights), how far a bar goes to the hardest bar (`peak`) and where the Beginner grade ends.
 */
export const candidatesSchema = z.record(
  z.string().min(1),
  z.strictObject({
    peak: z.number().min(0).max(1).optional(),
    beginnerEnd: z.number().positive().optional(),
    weights: z.partialRecord(z.enum(FIT_FEATURES), z.number().min(0)).optional(),
  }),
);
export type Candidates = z.infer<typeof candidatesSchema>;

/** The name today's weights go by in the report. */
export const TODAY = 'today';

/** A candidate's weight for each of `FIT_FEATURES`. */
export function weightsOf(candidate: Candidates[string]): number[] {
  const today = fitPrior();
  return FIT_FEATURES.map((f, i) => candidate.weights?.[f] ?? today[i]!);
}

export interface WeightsCheck {
  /** The bench's stretches, the measures being the note count and each candidate's score. */
  rows: BenchRow[];
  /** For each candidate but the reference, whether it orders the set better, luck aside. */
  verdicts: Record<string, Verdict>;
  /** For each candidate, `tail` fitted to the set's grades; only on a set of grades. */
  tails: Record<string, TailFit>;
}

const dot = (w: readonly number[], x: readonly number[]) => w.reduce((s, v, i) => s + v * x[i]!, 0);

/**
 * Every candidate over the set. `itemsWith` reads the set as a candidate scores it (its hardest bar and movement found with
 * its own weights); `reference` is the candidate the others must beat. Tails are fitted only on
 * a set of grades: `graded`, never a set ordered by pages.
 */
export function checkWeights(manifest: Manifest, itemsWith: (peak: number, weights: readonly number[]) => readonly BenchItem[], candidates: Candidates, options: { reference: string; graded: boolean }): WeightsCheck {
  const { reference, graded } = options;
  const all: Candidates = { [TODAY]: {}, ...candidates };
  const scores = Object.entries(all).map(([name, c]) => {
    const weights = weightsOf(c);
    const items = itemsWith(c.peak ?? DIFFICULTY_WEIGHTS.piece.peak, weights);
    return { name, items, end: c.beginnerEnd ?? DIFFICULTY_WEIGHTS.beginnerEnd, of: items.map((it) => dot(weights, it.fit)) };
  });
  const items = scores[0]!.items.map((it, i) => ({ ...it, measures: { notes: it.measures['notes'] ?? 0, ...Object.fromEntries(scores.map((s) => [s.name, s.of[i]!])) } }));
  const acrossBooks = manifest.order === 'across-books';
  const rows = benchRows(items, { acrossBooks });
  const verdicts = Object.fromEntries(scores.filter((s) => s.name !== reference).map((s) => [s.name, pairedGate(items, s.name, reference, { acrossBooks })]));
  const tails = graded ? Object.fromEntries(scores.map((s) => [s.name, fitTail(items.map((it, i) => ({ id: it.id, label: it.label, score: s.of[i]!, points: targetPoints(it.label, manifest.label) })), s.end)])) : {};
  return { rows, verdicts, tails };
}

const points = (x: number) => `${x > 0 ? '+' : ''}${(x * 100).toFixed(1)}`;

function verdictLine(name: string, reference: string, { accepted, whole, stretches }: Verdict): string {
  const harmed = stretches.filter((s) => s.harmed).map((s) => `${s.name} (${points(s.gain)})`);
  const why = accepted ? 'better' : harmed.length > 0 ? `clearly worse in ${harmed.join('; ')}` : whole.high < 0 ? 'worse' : 'no clear difference';
  return `${name}: ${accepted ? 'PASSES' : 'does not pass'}, ${why}. Pairs in order against ${reference}: ${points(whole.gain)} points in ${whole.name} (${points(whole.low)} to ${points(whole.high)})`;
}

/** The report: a line a stretch with the note count and every candidate, then each candidate's verdict, then the tails. */
export function weightsReport(name: string, check: WeightsCheck, reference: string, skipped: readonly { id: string; reason: string }[] = []): string[] {
  const names = Object.keys(check.rows[0]?.measures ?? {});
  const width = Math.max(...check.rows.map((r) => r.name.length), 8);
  const pct = (x: number) => (Number.isNaN(x) ? '-' : x.toFixed(3));
  return [
    `${name}: pairs right in each stretch (0.500 is a coin)`,
    `${''.padEnd(width)}  ${'pairs'.padStart(6)}  ${names.map((n) => n.padStart(9)).join('  ')}`,
    ...check.rows.map((r) => `${r.name.padEnd(width)}  ${String(r.pairs).padStart(6)}  ${names.map((n) => pct(r.measures[n]!.accuracy).padStart(Math.max(9, n.length))).join('  ')}`),
    ...Object.entries(check.verdicts).map(([n, verdict]) => verdictLine(n, reference, verdict)),
    ...Object.entries(check.tails).map(([n, t]) => `${n}: tail ${t.tail}, mean error ${t.mae.toFixed(1)} points, right grade ${Math.round(t.sameGrade * 100)}%, ${t.used} of ${t.items} above Beginner, ${t.belowBeginnerEnd} graded above it but scored inside it, rank correlation ${t.spearman.toFixed(3)}`),
    ...(skipped.length > 0 ? [`Not read (${skipped.length}):`, ...skipped.map((x) => `  ${x.id}: ${x.reason}`)] : []),
    'Fitted nothing that is kept, nothing written.',
  ];
}
