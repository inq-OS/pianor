import { PPQ } from '../chart';

/**
 * A played rhythm sorted among its rivals (core_22 rule 21): is the dotted pair a dotted pair or an even one, are two eighths
 * even or swung, is a triplet a triplet or three eighths. Only gaps are compared with gaps beside them, so neither the
 * student's tempo nor a pace that drifts counts.
 *
 * - **Shape.** Two gaps that fill beats together (a dotted quarter and its eighth, two eighths, two quarters, a half and a
 *   quarter) are one figure, read by the ratio of the two on a log scale. The written ratio's rival is the even pair, and an
 *   even pair's rival is the swung one inside a beat (2 to 1) and the dotted one over beats (3 to 1).
 * - **Size.** A figure, a triplet's three gaps as one, or a gap alone is read by its length against the pace of the gaps
 *   beside it. The rival is half or twice the length, for a triplet three plain eighths (one and a half).
 *
 * The boundary stands half-way between the written value and its rival, with an unsure band round it that says nothing. A run
 * decides each figure over all its places, so one wobble does not; a place that sounds like the rival is never called right by the
 * others, and one far past it (a stop) is wrong on its own.
 * Pure. AX-3 provisional: `RHYTHM_SORT`, measured on `synthetic` players only (tests/helpers/rhythmPlay.ts).
 */
export const RHYTHM_SORT = {
  /** Half the unsure band, as a share of the way from the written value to its rival (the boundary is at a half). */
  unsure: 0.1,
  /** The rival of a figure's or a gap's size: this many times as long, or as short. */
  sizeRival: 2,
  /** The rival of a triplet's size: three eighths in place of three in a beat. */
  tripletRival: 1.5,
  /** A place this many times as far off as its rival is wrong whatever the run's other places say (a stop). */
  mistake: 1.5,
  /** Figures on each side whose pace a size is read against. */
  beside: 2,
} as const;

/** One gap between two onsets, in the order played. */
export interface PlayedGap {
  /** Written length in ticks, and where it starts in its bar. */
  ticks: number;
  start: number;
  /** The bar's full length in ticks, and the meter's pulse (`pulseTicks`): a quarter in x/4, a dotted quarter in 6/8. */
  bar: number;
  beat: number;
  /** Played length (ms); null when a step beside it had a wrong key or was not played. */
  playedMs: number | null;
  /** Lengths the gap may be heard at (ms at any tempo), more than one in a swing piece (core_09.AC80). */
  writtenMs: readonly number[];
}

export type RhythmVerdict = 'right' | 'wrong' | 'unsure';

/** One or more gaps read together, by their place in the run. */
interface Figure {
  at: number;
  gaps: readonly PlayedGap[];
}

const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);
const ticksOf = (figure: Figure): number => sum(figure.gaps.map((g) => g.ticks));
const playedOf = (figure: Figure): number => sum(figure.gaps.map((g) => g.playedMs ?? 0));

/** Three even gaps that fill a beat (or two, or half of one) from where it starts: a triplet, or a beat's three eighths in 6/8. */
const isThree = (gaps: readonly PlayedGap[]): boolean => {
  const [first] = gaps;
  if (!first || gaps.length !== 3 || !gaps.every((g) => g.ticks === first.ticks)) return false;
  const span = first.ticks * 3;
  return first.start % span === 0 && (span % first.beat === 0 || first.beat % span === 0);
};
/** A length no plain note writes: a third of one, off the grid of sixty-fourths. */
const isTuplet = (ticks: number): boolean => ticks % (PPQ / 16) !== 0;

const PAIR_RATIOS = [1, 2, 3];
/** The longer written length over the shorter. */
const ratioOf = (a: PlayedGap, b: PlayedGap): number => Math.max(a.ticks, b.ticks) / Math.min(a.ticks, b.ticks);
/** Two gaps fill beats together, or an even part of one, and stand where that length starts. */
const isPair = ([a, b]: readonly PlayedGap[]): boolean => {
  if (!a || !b) return false;
  const span = a.ticks + b.ticks, ratio = ratioOf(a, b);
  if (!PAIR_RATIOS.includes(ratio) || a.start % span !== 0) return false;
  // two halves are each long enough to be read alone; a half and a quarter are a figure where three beats fill the bar, not in 4/4
  if (ratio === 1 && span > 2 * PPQ) return false;
  return ratio === 2 ? span === a.beat || span === a.bar : span % a.beat === 0 || a.beat % span === 0;
};

/** The run's gaps gathered into figures; a gap that was not played clean stands in none and parts what is beside it. */
function figuresOf(gaps: readonly PlayedGap[]): Figure[] {
  const out: Figure[] = [];
  for (let k = 0; k < gaps.length;) {
    const clean = (n: number) => {
      const part = gaps.slice(k, k + n);
      return part.length === n && part.every((g) => g.playedMs !== null && g.playedMs > 0) ? part : [];
    };
    const size = isThree(clean(3)) ? 3 : isPair(clean(2)) ? 2 : 1;
    if (clean(size).length > 0) out.push({ at: k, gaps: clean(size) });
    k += size;
  }
  return out;
}

/**
 * The middle of `values` by weight, so a stop beside a gap does not move the pace it is read against. Of two that weigh the
 * same it is half-way between, or null when they lie as far apart as two note values: then either may be the wrong one.
 */
function weightedMedian(values: readonly { value: number; weight: number }[]): number | null {
  const sorted = [...values].sort((a, b) => a.value - b.value);
  const half = sum(sorted.map((v) => v.weight)) / 2;
  let seen = 0;
  for (const [i, { value, weight }] of sorted.entries()) {
    seen += weight;
    const next = sorted[i + 1]?.value;
    if (seen === half && next !== undefined) return next / value >= Math.sqrt(RHYTHM_SORT.sizeRival) ? null : (value + next) / 2;
    if (seen > half) return value;
  }
  return sorted.at(-1)!.value;
}

/** How far a played log value stands from the nearest of the written ones, 1 being the rival. */
const off = (played: number, written: readonly number[], rival: number): number => {
  const low = Math.min(...written), high = Math.max(...written);
  return (played < low ? played - low : played > high ? played - high : 0) / Math.log(rival);
};

/** A pair's shape against its rival; null for a figure that has none. */
function shapeOff({ gaps }: Figure): number | null {
  const [a, b] = gaps;
  if (!a || !b || gaps.length > 2) return null;
  const ratio = ratioOf(a, b);
  const rival = ratio > 1 ? ratio : a.ticks + b.ticks <= a.beat ? 2 : 3;
  const written = a.writtenMs.map((ms, i) => Math.log(ms / (b.writtenMs[i] ?? b.writtenMs[0]!)));
  return off(Math.log(a.playedMs! / b.playedMs!), written, rival);
}

/** A figure's size against the pace of the figures beside it; null when they give none. */
function sizeOff(figures: readonly Figure[], i: number): number | null {
  const figure = figures[i]!;
  const paceOf = (f: Figure, heard: number) => playedOf(f) / sum(f.gaps.map((g) => g.writtenMs[heard] ?? g.writtenMs[0]!));
  const beside = figures.slice(Math.max(0, i - RHYTHM_SORT.beside), i + RHYTHM_SORT.beside + 1).filter((f) => f !== figure);
  if (beside.length === 0) return null;
  const pace = weightedMedian(beside.map((f) => ({ value: paceOf(f, 0), weight: ticksOf(f) })));
  if (pace === null) return null;
  const written = figure.gaps[0]!.writtenMs.map((_, heard) => Math.log(playedOf(figure) / paceOf(figure, heard)));
  return off(Math.log(playedOf(figure) / pace), written, isTuplet(figure.gaps[0]!.ticks) ? RHYTHM_SORT.tripletRival : RHYTHM_SORT.sizeRival);
}

const verdictOf = (share: number): RhythmVerdict => {
  const far = Math.abs(share);
  return far < 0.5 - RHYTHM_SORT.unsure ? 'right' : far > 0.5 + RHYTHM_SORT.unsure ? 'wrong' : 'unsure';
};

/**
 * The verdict on each place of one measure: a place far past its rival is wrong on its own and leaves its pool; the pool of a
 * figure's other places decides them, but never calls right a place that sounds like its rival.
 */
function pooled(places: readonly { key: string; share: number | null }[]): (RhythmVerdict | null)[] {
  const isMistake = (share: number) => Math.abs(share) >= RHYTHM_SORT.mistake;
  const pools = new Map<string, number[]>();
  for (const { key, share } of places) if (share !== null && !isMistake(share)) pools.set(key, [...(pools.get(key) ?? []), Math.max(-1, Math.min(1, share))]);
  return places.map(({ key, share }) => {
    if (share !== null && isMistake(share)) return 'wrong';
    const pool = pools.get(key);
    if (!pool) return null;
    const verdict = verdictOf(sum(pool) / pool.length);
    return verdict === 'right' && share !== null && Math.abs(share) >= 1 ? 'unsure' : verdict;
  });
}

/** Each gap of a run sorted: right, wrong, or unsure (which counts neither way); null for a gap not played clean, or with no pace beside it to read it by. */
export function sortRhythm(gaps: readonly PlayedGap[]): (RhythmVerdict | null)[] {
  const figures = figuresOf(gaps);
  // where a lone gap stands in its pair of beats is part of its key, or a long and a short one would cancel out
  const keyOf = (f: Figure) => `${f.gaps.map((g) => g.ticks).join('+')}@${f.gaps[0]!.start % (2 * ticksOf(f))}`;
  const shapes = pooled(figures.map((f) => ({ key: keyOf(f), share: shapeOff(f) })));
  const sizes = pooled(figures.map((f, i) => ({ key: keyOf(f), share: sizeOff(figures, i) })));
  const out: (RhythmVerdict | null)[] = gaps.map(() => null);
  figures.forEach((figure, i) => {
    const said = [shapes[i], sizes[i]].filter((v) => v != null);
    if (said.length === 0) return;
    const verdict = said.includes('wrong') ? 'wrong' : said.includes('unsure') ? 'unsure' : 'right';
    figure.gaps.forEach((_, j) => { out[figure.at + j] = verdict; });
  });
  return out;
}
