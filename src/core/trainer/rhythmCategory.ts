import { PPQ } from '../chart';

/**
 * A played rhythm sorted among its rivals (core_22 rule 21): is the dotted pair a dotted pair or an even one, are two eighths
 * even or swung, is a triplet a triplet or three eighths. Only gaps are compared with gaps beside them, so neither the
 * student's tempo nor a pace that drifts counts.
 *
 * - **Shape.** Two gaps that fill beats together (a dotted quarter and its eighth, two eighths, two quarters, a half and a
 *   quarter) are one figure, read by the ratio of the two on a log scale. The written ratio's rival is the even pair, and an
 *   even pair's rival is the swung one inside a beat (2 to 1) and the dotted one over beats (3 to 1).
 * - **Size.** A figure or a gap alone is read by its length against the pace of the figures beside it, a stop left out. The
 *   rival is half or twice the length, but the dot left out for what holds a dot, and three plain notes for a triplet.
 *
 * A three (a triplet, or a beat's three eighths in 6/8) is one figure, read by its size; the eighths of 6/8, which no
 * size tells from another rhythm in the beat, are also read each against the other two. The boundary stands half-way between the written value and its rival, with an unsure band round
 * it that says nothing. A run decides each figure over all its places, so one wobble does not; a place that by itself says the
 * opposite of the others gives no answer, and one that sounds like its rival, or lies past it (a stop), is wrong on its own.
 * Pure. AX-3 provisional: `RHYTHM_SORT`, measured on `synthetic` players only (tests/helpers/rhythmPlay.ts).
 */
export const RHYTHM_SORT = {
  /** Half the unsure band, as a share of the way from the written value to its rival (the boundary is at a half). */
  unsure: 0.1,
  /** The rival of a figure's or a gap's size: this many times as long, or as short. */
  sizeRival: 2,
  /** The shorter rival of a dotted length alone, and of a pair that holds one: the dot left out. */
  dotAlone: 3 / 2,
  dotInPair: 4 / 3,
  /** The longer rival of a triplet: three plain eighths in place of three in a beat. */
  tripletAsPlain: 3 / 2,
  /** A place as far off as this share of the way to its rival is wrong whatever the run's other places say, and no part of their pool. */
  mistake: 1,
  /** The rival inside a 6/8 beat's three eighths: one of them this many times as long as the other two. */
  threeRival: 3,
  /** Figures on each side whose pace a size is read against. */
  beside: 2,
  /** Figures on each side whose gaps say what the pace is there, so a stop is not read as one. */
  around: 4,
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

/** A length no plain note writes: a third of one, off the grid of sixty-fourths. */
const isTuplet = (ticks: number): boolean => ticks % (PPQ / 16) !== 0;
/** A dotted length: three of a plain one. */
const isDotted = (ticks: number): boolean => ticks % 3 === 0 && Number.isInteger(Math.log2((4 * PPQ * 3) / ticks));

/** Three even gaps read as one: a triplet, or the three eighths of a dotted quarter's beat, from where they start. */
const isThree = (gaps: readonly PlayedGap[]): boolean => {
  const [first] = gaps;
  if (!first || gaps.length !== 3 || !gaps.every((g) => g.ticks === first.ticks)) return false;
  const span = first.ticks * 3;
  return first.start % span === 0 && (isTuplet(first.ticks) || (span === first.beat && isDotted(span)));
};

const PAIR_RATIOS = [1, 2, 3];
/** The longer written length over the shorter. */
const ratioOf = (a: PlayedGap, b: PlayedGap): number => Math.max(a.ticks, b.ticks) / Math.min(a.ticks, b.ticks);
/** Two gaps fill beats together, or an even part of one, and stand where that length starts. */
const isPair = ([a, b]: readonly PlayedGap[]): boolean => {
  if (!a || !b) return false;
  const span = a.ticks + b.ticks, ratio = ratioOf(a, b);
  if (!PAIR_RATIOS.includes(ratio) || a.start % span !== 0 || a.start + span > a.bar) return false;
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

/** The middle of `values` by weight; half-way between two that share it. */
function weightedMedian(values: readonly { value: number; weight: number }[]): number {
  const sorted = [...values].sort((a, b) => a.value - b.value);
  const half = sum(sorted.map((v) => v.weight)) / 2;
  let seen = 0;
  for (const [i, { value, weight }] of sorted.entries()) {
    seen += weight;
    if (seen === half && sorted[i + 1]) return (value + sorted[i + 1]!.value) / 2;
    if (seen > half) return value;
  }
  return sorted.at(-1)!.value;
}

/** How far a played log value stands from the nearest of the written ones, 1 being the rival. */
const off = (played: number, written: readonly number[], rival: number): number => {
  const low = Math.min(...written), high = Math.max(...written);
  return (played < low ? played - low : played > high ? played - high : 0) / Math.log(rival);
};

/**
 * How a figure's gaps share its time, each part against its rival: a pair by the ratio of the two, a beat's three
 * eighths by each against the other two. Empty for a gap alone, and for a triplet, whose gaps are too short to say it one by one.
 */
function shapeOff({ gaps }: Figure): number[] {
  const [a, b] = gaps;
  if (!a || !b) return [];
  if (gaps.length === 3) {
    if (isTuplet(a.ticks)) return [];
    const played = gaps.map((g) => Math.log(g.playedMs!));
    return played.map((ms) => off(ms - (sum(played) - ms) / 2, [0], RHYTHM_SORT.threeRival));
  }
  const ratio = ratioOf(a, b);
  const rival = ratio > 1 ? ratio : a.ticks + b.ticks <= a.beat ? 2 : 3;
  const written = a.writtenMs.map((ms, i) => Math.log(ms / (b.writtenMs[i] ?? b.writtenMs[0]!)));
  return [off(Math.log(a.playedMs! / b.playedMs!), written, rival)];
}

const paceOf = (gaps: readonly PlayedGap[], heard = 0): number => sum(gaps.map((g) => g.playedMs ?? 0)) / sum(gaps.map((g) => g.writtenMs[heard] ?? g.writtenMs[0]!));

/** Up to `count` figures on each side of one, from those within `RHYTHM_SORT.around` that `use` lets in, nearest first. */
function besideOf(figures: readonly Figure[], i: number, count: number, use: (figure: Figure) => boolean): Figure[] {
  const { around } = RHYTHM_SORT;
  return [...figures.slice(Math.max(0, i - around), i).filter(use).slice(-count), ...figures.slice(i + 1, i + 1 + around).filter(use).slice(0, count)];
}

const isPlain = ({ gaps }: Figure): boolean => !isTuplet(gaps[0]!.ticks);

/** The figures whose pace is that of the gaps around them, each gap counted once: a stop is no pace to read its neighbours by. */
function steadyFigures(figures: readonly Figure[]): Set<Figure> {
  const steady = figures.filter((figure, i) => {
    const around = [figure, ...besideOf(figures, i, RHYTHM_SORT.around, (f) => isPlain(f) === isPlain(figure))].flatMap((f) => f.gaps);
    const usual = weightedMedian(around.map((g) => ({ value: paceOf([g]), weight: 1 })));
    return Math.abs(Math.log(paceOf(figure.gaps) / usual)) < Math.log(RHYTHM_SORT.sizeRival) / 2;
  });
  return new Set(steady);
}

/**
 * The size rivals of a figure, how many times as short and as long: a value of twice or half the length, but for a dot left out
 * (alone, or in a pair, a dotted quarter and an eighth played as a quarter and an eighth) and a triplet played as plain notes.
 */
function sizeRivalsOf({ gaps }: Figure): { shorter: number; longer: number } {
  const { sizeRival, dotAlone, dotInPair, tripletAsPlain } = RHYTHM_SORT;
  const [a, b] = gaps;
  if (isTuplet(a!.ticks)) return { shorter: sizeRival, longer: tripletAsPlain };
  if (!b) return { shorter: isDotted(a!.ticks) ? dotAlone : sizeRival, longer: sizeRival };
  return { shorter: gaps.length === 2 && ratioOf(a!, b) === 3 ? dotInPair : sizeRival, longer: sizeRival };
}

/**
 * The pace beside a figure: that of the plain figures where there are any, for a triplet is read against the beat. Null when
 * there is none, or when the plain ones say another pace than all of them together: a lone quarter among triplets that was
 * held too long is no word against them all, nor are triplets played as plain notes a word against the quarters.
 */
function paceBeside(figures: readonly Figure[], steady: ReadonlySet<Figure>, i: number): number | null {
  const paceAmong = (use: (figure: Figure) => boolean): number | null => {
    const beside = besideOf(figures, i, RHYTHM_SORT.beside, (f) => steady.has(f) && use(f));
    return beside.length === 0 ? null : weightedMedian(beside.map((f) => ({ value: paceOf(f.gaps), weight: ticksOf(f) })));
  };
  const all = paceAmong(() => true), plain = paceAmong(isPlain);
  if (all === null || plain === null) return all;
  return Math.abs(Math.log(plain / all)) < Math.log(RHYTHM_SORT.tripletAsPlain) / 2 ? plain : null;
}

/** A figure's size against the pace beside it; empty when there is none to read it by. */
function sizeOff(figures: readonly Figure[], steady: ReadonlySet<Figure>, i: number): number[] {
  const figure = figures[i]!;
  const pace = paceBeside(figures, steady, i);
  if (pace === null) return [];
  const written = figure.gaps[0]!.writtenMs.map((_, heard) => Math.log(playedOf(figure) / paceOf(figure.gaps, heard)));
  const played = Math.log(playedOf(figure) / pace);
  const { shorter, longer } = sizeRivalsOf(figure);
  return [off(played, written, played < Math.min(...written) ? shorter : longer)];
}

const verdictOf = (share: number): RhythmVerdict => {
  const far = Math.abs(share);
  return far < 0.5 - RHYTHM_SORT.unsure ? 'right' : far > 0.5 + RHYTHM_SORT.unsure ? 'wrong' : 'unsure';
};

/** One measure of one place: what is pooled with it, and how far off it is (1 is the rival). */
interface Place {
  key: string;
  share: number;
}

/**
 * The verdict on each place: as far off as its rival it is wrong on its own and leaves its pool; the pool of a figure's other places
 * decides them, and a place that by itself says the opposite of its pool gives no answer.
 */
function verdicts(places: readonly (readonly Place[])[]): (RhythmVerdict | null)[] {
  const isMistake = (share: number) => Math.abs(share) >= RHYTHM_SORT.mistake;
  const pools = new Map<string, number[]>();
  for (const { key, share } of places.flat()) if (!isMistake(share)) pools.set(key, [...(pools.get(key) ?? []), Math.max(-1, Math.min(1, share))]);
  const verdict = ({ key, share }: Place): RhythmVerdict => {
    if (isMistake(share)) return 'wrong';
    const pool = pools.get(key)!;
    const all = verdictOf(sum(pool) / pool.length), own = verdictOf(share);
    return own !== 'unsure' && own !== all ? 'unsure' : all;
  };
  return places.map((measures) => {
    const said = measures.map(verdict);
    return said.length === 0 ? null : said.includes('wrong') ? 'wrong' : said.includes('unsure') ? 'unsure' : 'right';
  });
}

/** Each gap of a run sorted: right, wrong, or unsure (which counts neither way); null for a gap not played clean, or with no pace beside it to read it by. */
export function sortRhythm(gaps: readonly PlayedGap[]): (RhythmVerdict | null)[] {
  const figures = figuresOf(gaps);
  // where a lone gap stands in its pair of beats is part of its key, or a long and a short one would cancel out
  const keyOf = (f: Figure) => `${f.gaps.map((g) => g.ticks).join('+')}@${f.gaps[0]!.start % (2 * ticksOf(f))}`;
  const steady = steadyFigures(figures);
  const sorted = verdicts(figures.map((f, i) => [
    ...shapeOff(f).map((share, part) => ({ key: `${keyOf(f)} shape ${part}`, share })),
    ...sizeOff(figures, steady, i).map((share) => ({ key: `${keyOf(f)} size`, share })),
  ]));
  const out: (RhythmVerdict | null)[] = gaps.map(() => null);
  figures.forEach((figure, i) => figure.gaps.forEach((_, j) => { out[figure.at + j] = sorted[i]!; }));
  return out;
}
