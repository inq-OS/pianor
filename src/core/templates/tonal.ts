/**
 * Two objective numbers on every made pair (core_21 rule 31, outside review point 6): its fit to a key and its surprise
 * against the old books' phrases. The fit is the Krumhansl-Kessler key finding (1990): the correlation of the tune's
 * pitch classes, weighed by how long each sounds, with the profile of the key that fits best of the 24. The surprise is
 * the mean information content of the tune's moves (bits a move), as IDyOM reads a melody (Pearce 2005), cut down to one
 * model: how often the books' right hands move by each interval after each interval, add-one smoothed. A pair beyond the
 * books' tails is refused, so a made tune is as tonal and as expected as real beginner music. Pure.
 */
import { z } from 'zod';

export const TONAL_MODEL_SCHEMA_VERSION = 1;

/** Krumhansl and Kessler's probe-tone ratings, from the home note up by half steps. */
export const KK_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88] as const;
export const KK_MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17] as const;

/** `AX-3 provisional:` a move wider than this many half steps is counted as this wide. */
export const MOVE_LIMIT = 12;
/** The rows of the counts: one per move, then the tune's start. */
const MOVES = 2 * MOVE_LIMIT + 1;
const START = MOVES;
/** `AX-3 provisional:` the corpus tails a pair must stay inside (TODO(R2) in core_21). */
export const TAIL_LOW = 0.05;
export const TAIL_HIGH = 0.95;

export interface TonalNote {
  readonly tick: number;
  readonly dur: number;
  readonly midi: number;
}

/** A made pair's two numbers; the surprise is null where no model of the books was given. */
export interface TonalNumbers {
  readonly keyFit: number;
  readonly surprise: number | null;
}

const tailSchema = z.object({ low: z.number(), high: z.number() });
const tonalModelSchema = z.object({
  schemaVersion: z.literal(TONAL_MODEL_SCHEMA_VERSION),
  /** How often each move follows each move (rows: the move before, -12..12, then the start; columns: the move, -12..12). */
  counts: z.array(z.array(z.int().nonnegative()).length(MOVES)).length(MOVES + 1),
  keyFit: tailSchema,
  surprise: tailSchema,
});

/** The books' move counts and the tails of their key fit and surprise (`content/bank/tonal-model.json`). */
export type TonalModel = z.infer<typeof tonalModelSchema>;
export type MoveCounts = TonalModel['counts'];

export function parseTonalModel(raw: unknown): { ok: true; model: TonalModel } | { ok: false; error: string } {
  const read = tonalModelSchema.safeParse(raw);
  return read.success ? { ok: true, model: read.data } : { ok: false, error: read.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') };
}

function correlation(a: readonly number[], b: readonly number[]): number {
  const mean = (x: readonly number[]) => x.reduce((s, v) => s + v, 0) / x.length;
  const ma = mean(a);
  const mb = mean(b);
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    ab += (a[i]! - ma) * (b[i]! - mb);
    aa += (a[i]! - ma) ** 2;
    bb += (b[i]! - mb) ** 2;
  }
  return aa === 0 || bb === 0 ? 0 : ab / Math.sqrt(aa * bb);
}

/** The key of the 24 whose profile the tune fits best, and how well (a correlation, -1 to 1). */
export function keyFit(notes: readonly TonalNote[]): { fit: number; tonic: number; minor: boolean } {
  const classes = new Array<number>(12).fill(0);
  for (const n of notes) classes[((n.midi % 12) + 12) % 12]! += n.dur;
  let best = { fit: -Infinity, tonic: 0, minor: false };
  for (const minor of [false, true]) {
    const profile = minor ? KK_MINOR : KK_MAJOR;
    for (let tonic = 0; tonic < 12; tonic++) {
      const rotated = classes.map((_, pc) => profile[(pc - tonic + 12) % 12]!);
      const fit = correlation(classes, rotated);
      if (fit > best.fit) best = { fit, tonic, minor };
    }
  }
  return best;
}

/** The tune as heard on top: at each onset, the highest note that starts there. */
export function melodyOf(notes: readonly TonalNote[]): number[] {
  const top = new Map<number, number>();
  for (const n of notes) top.set(n.tick, Math.max(top.get(n.tick) ?? -Infinity, n.midi));
  return [...top.entries()].sort((a, b) => a[0] - b[0]).map(([, midi]) => midi);
}

/** The moves between the notes, in half steps, clamped to `MOVE_LIMIT`. */
export function movesOf(melody: readonly number[]): number[] {
  return melody.slice(1).map((m, i) => Math.max(-MOVE_LIMIT, Math.min(MOVE_LIMIT, m - melody[i]!)));
}

/** How often each move follows each move (the start counted as one) in the tunes. */
export function moveCounts(melodies: readonly (readonly number[])[]): MoveCounts {
  const counts = Array.from({ length: MOVES + 1 }, () => new Array<number>(MOVES).fill(0));
  for (const melody of melodies) {
    let before = START;
    for (const move of movesOf(melody)) {
      const at = move + MOVE_LIMIT;
      counts[before]![at]! += 1;
      before = at;
    }
  }
  return counts;
}

/** The tune's mean information content, bits a move, under the counts (less `without`, for a tune left out of them). */
export function surpriseOf(counts: MoveCounts, melody: readonly number[], without?: MoveCounts): number {
  const moves = movesOf(melody);
  if (moves.length === 0) return 0;
  const count = (row: number, col: number) => counts[row]![col]! - (without?.[row]![col] ?? 0);
  let bits = 0;
  let before = START;
  for (const move of moves) {
    const at = move + MOVE_LIMIT;
    let total = 0;
    for (let c = 0; c < MOVES; c++) total += count(before, c);
    bits -= Math.log2((count(before, at) + 1) / (total + MOVES));
    before = at;
  }
  return bits / moves.length;
}

/** The values at `TAIL_LOW` and `TAIL_HIGH` (nearest rank below). */
export function tailsOf(values: readonly number[]): { low: number; high: number } {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (f: number) => sorted[Math.floor(f * (sorted.length - 1))] ?? 0;
  return { low: at(TAIL_LOW), high: at(TAIL_HIGH) };
}

/** A made pair's numbers: the fit of its melody's key and, with a model, its surprise. */
export function tonalNumbers(notes: readonly TonalNote[], model?: TonalModel): TonalNumbers {
  const round = (x: number) => Math.round(x * 1000) / 1000;
  return { keyFit: round(keyFit(notes).fit), surprise: model ? round(surpriseOf(model.counts, melodyOf(notes))) : null };
}

/** Why a pair is beyond the books' tails, or null: a key fit below the low tail, a surprise beyond either. */
export function tonalProblem(model: TonalModel, numbers: TonalNumbers): string | null {
  if (numbers.keyFit < model.keyFit.low) return 'fits no key as well as the books do';
  if (numbers.surprise === null) return null;
  if (numbers.surprise > model.surprise.high) return 'moves more surprisingly than the books do';
  if (numbers.surprise < model.surprise.low) return 'moves more predictably than the books do';
  return null;
}

/** The notes one hand plays in a chart (its play tracks of that hand), as the tonal numbers read a tune. */
export function handNotes(chart: { readonly tracks: readonly { readonly id: string; readonly role: string; readonly hand: 'RH' | 'LH' | null }[]; readonly notes: readonly (TonalNote & { readonly track: string })[] }, hand: 'RH' | 'LH'): TonalNote[] {
  const ids = new Set(chart.tracks.filter((t) => t.role === 'play' && t.hand === hand).map((t) => t.id));
  return chart.notes.filter((n) => ids.has(n.track));
}
