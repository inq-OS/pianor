/**
 * How alike a set of made phrases is to the books' (core_21 rule 35), after Yang and Lerch 2018 (mgeval,
 * docs/knowledge/research-library.md): one measure at a time, the distances among the books' phrases against those from them
 * to the made ones, and how far the two spreads overlap. Two halves of the books, drawn again and again, say how much
 * overlap the same music gives: a made set below that is unlike them there. It tells where to look, never whether a tune is good.
 */
import type { Chart } from '../../src/core/chart';
import { PPQ } from '../../src/core/chart';
import { soundingTicks } from '../../src/core/autoplay';
import { tieLinks } from '../../src/core/chart/ties';
import { mulberry32 } from '../../src/core/random';

/** The note lengths told apart, in ticks; any other counts as the nearest. */
const LENGTHS = [0.125, 0.25, 1 / 3, 0.375, 0.5, 2 / 3, 0.75, 1, 1.5, 2, 3, 4].map((beats) => beats * PPQ);
/** Moves told apart, in half steps: an octave and wider are one. */
const WIDEST = 12;
const BINS = 25;
/** How often the books are split in two, and the share of splits left out at each end. */
const SPLITS = 40;
const TAIL = 0.05;

export const LIKENESS_MEASURES = ['lengths', 'lengthMoves', 'notesPerBar', 'moves', 'range', 'meanMove', 'pitchClasses', 'lastNote'] as const;
export type LikenessMeasure = (typeof LIKENESS_MEASURES)[number];
const NAMES: Readonly<Record<LikenessMeasure, string>> = {
  lengths: 'note lengths', lengthMoves: 'which length follows which', notesPerBar: 'notes a bar', moves: 'sizes of moves', range: 'range (half steps)', meanMove: 'mean move (half steps)', pitchClasses: 'pitch classes', lastNote: 'length of the last note (beats)',
};

/** A phrase as each measure sees it: one number, or shares that add up to 1. */
export type PhraseNumbers = Readonly<Record<LikenessMeasure, readonly number[]>>;

const nearestLength = (ticks: number) => LENGTHS.reduce((best, l, i) => (Math.abs(l - ticks) < Math.abs(LENGTHS[best]! - ticks) ? i : best), 0);

function shares(size: number, at: readonly number[]): number[] {
  const out = Array.from({ length: size }, () => 0);
  for (const i of at) out[i]! += 1 / at.length;
  return out;
}

/** The numbers of a one-hand phrase, its notes in the order they start; a note tied on is part of the one before. */
export function phraseNumbers(chart: Chart): PhraseNumbers {
  const play = new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
  const { continuations } = tieLinks(chart, play);
  const notes = chart.notes.map((n, i) => ({ ...n, dur: soundingTicks(chart, i) })).filter((n, i) => play.has(n.track) && !continuations.has(i)).sort((a, b) => a.tick - b.tick || b.midi - a.midi);
  const lengths = notes.map((n) => nearestLength(n.dur));
  const moves = notes.slice(1).map((n, i) => Math.abs(n.midi - notes[i]!.midi));
  const midis = notes.map((n) => n.midi);
  return {
    lengths: shares(LENGTHS.length, lengths),
    lengthMoves: shares(LENGTHS.length ** 2, lengths.slice(1).map((l, i) => lengths[i]! * LENGTHS.length + l)),
    notesPerBar: [notes.length / Math.max(1, chart.bars.length)],
    moves: shares(WIDEST + 1, moves.map((m) => Math.min(WIDEST, m))),
    range: [midis.length > 0 ? Math.max(...midis) - Math.min(...midis) : 0],
    meanMove: [moves.reduce((s, m) => s + m, 0) / Math.max(1, moves.length)],
    pitchClasses: shares(12, midis.map((m) => m % 12)),
    lastNote: [(notes.at(-1)?.dur ?? 0) / PPQ],
  };
}

/** The part two spreads of numbers share, 0 to 1, over `BINS` equal steps from 0 to the largest of both. */
export function overlapOf(a: readonly number[], b: readonly number[]): number {
  const top = Math.max(0, ...a.map(Math.abs), ...b.map(Math.abs));
  if (top === 0) return 1;
  const spread = (xs: readonly number[]) => shares(BINS, xs.map((x) => Math.min(BINS - 1, Math.floor((x / top) * BINS))));
  const other = spread(b);
  return spread(a).reduce((sum, x, i) => sum + Math.min(x, other[i]!), 0);
}

const distance = (a: readonly number[], b: readonly number[]) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]!) ** 2, 0));
const within = (set: readonly (readonly number[])[]) => set.flatMap((x, i) => set.slice(i + 1).map((y) => distance(x, y)));
const between = (a: readonly (readonly number[])[], b: readonly (readonly number[])[]) => a.flatMap((x) => b.map((y) => distance(x, y)));

export interface LikenessRow {
  readonly measure: LikenessMeasure;
  readonly overlap: number;
  /** What halves of the books give among themselves: from and to, the odd splits left out. */
  readonly books: readonly [number, number];
}

/** Each measure's overlap of `made` with `books`, beside that of the books' own halves; the same seed gives the same halves. */
export function likeness(books: readonly PhraseNumbers[], made: readonly PhraseNumbers[], seed: number): LikenessRow[] {
  return LIKENESS_MEASURES.map((measure) => {
    const of = (set: readonly PhraseNumbers[]) => set.map((p) => p[measure]);
    const mine = of(books);
    const random = mulberry32(seed);
    const halves = Array.from({ length: SPLITS }, () => {
      const order = mine.map((x) => ({ x, at: random() })).sort((a, b) => a.at - b.at).map(({ x }) => x);
      const half = order.slice(0, order.length >> 1);
      return overlapOf(within(half), between(half, order.slice(order.length >> 1)));
    }).sort((a, b) => a - b);
    const cut = Math.floor(SPLITS * TAIL);
    return { measure, overlap: overlapOf(within(mine), between(mine, of(made))), books: [halves[cut]!, halves[SPLITS - 1 - cut]!] };
  });
}

const percent = (x: number) => `${Math.round(100 * x)}%`;

export function renderLikeness(rows: readonly LikenessRow[]): string {
  return ['| measure | made overlaps the books by | halves of the books overlap by |', '| --- | --- | --- |', ...rows.map((r) => `| ${NAMES[r.measure]}${r.overlap < r.books[0] ? ' (unlike)' : ''} | ${percent(r.overlap)} | ${percent(r.books[0])} to ${percent(r.books[1])} |`)].join('\n');
}
