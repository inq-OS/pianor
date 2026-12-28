/**
 * The rhythm trainer's bars (ft_1_78 rule 2): the bars the old books write (core_21's rhythm cells) in each meter asked, and
 * parts of them put together anew, each with the level of the values ladder (core_22) that its hardest value needs. Pure.
 */
import { meterName, PPQ, type Meter } from '../chart';
import { itemOfThing, latestAnswers, LEVEL_RISE, levelsByThing, passesLevel, type Ladder } from '../concepts';
import { cellIdOf, statedDemand, statedThings, type HandCell, type RhythmCell } from '../templates';
import type { PracticeRecord } from '../trainer/noteBook';
import { RHYTHM_METERS, type RhythmMeter } from './meters.ts';
import { HOLDS_LEAST, RHYTHM_TRAINER } from './progress.ts';

/** One length of a rhythm; `tuplet`, of notes that share a beat unusually, how many of them stand in the time of how many: [5, 4] five sixteenths in the time of four. Triplet eighths need none. No rhythm the trainer draws has one. */
export type RhythmLength = RhythmCell['lengths'][number] & { readonly tuplet?: readonly [actual: number, normal: number] };

/**
 * A rhythm: one bar, or some in a row asked as one (`phraseOf`). Its name (the cell's), its meter, its lengths from bar to bar,
 * the level it needs, and how likely it is drawn beside the others.
 */
export interface RhythmBar {
  readonly id: string;
  readonly meter: Meter;
  /** The ticks of a pick-up before its first whole bar; its last bar is then short by as many. No rhythm the trainer draws has one. */
  readonly pickup?: number;
  /** Where the meter changes on the way: from which bar, counted from 0, and to what; the beat stays the same. No rhythm the trainer draws has one. */
  readonly changes?: readonly { readonly measure: number; readonly meter: Meter }[];
  /** Of several bars, how many still have their click; every one when left out. */
  readonly clicked?: number;
  /** How its pairs of eighths are played where that is what is asked: long and short, or alike. Left out, they are even and nothing tells the two apart. No rhythm the trainer draws has one. */
  readonly feel?: 'swing' | 'even';
  readonly lengths: readonly RhythmLength[];
  readonly level: number;
  readonly weight: number;
}

export const COMMON_TIME: Meter = { num: 4, den: 4 };
const isAsked = (name: string): name is RhythmMeter => (RHYTHM_METERS as readonly string[]).includes(name);
export const meterOf = (bar: RhythmBar): RhythmMeter => meterName(bar.meter) as RhythmMeter;

/** `of(bars, key)`, worked out once for a set of bars: a round asks the same of all of them again and again. */
function once<K, T>(of: (bars: readonly RhythmBar[], key: K) => T): (bars: readonly RhythmBar[], key: K) => T {
  const known = new WeakMap<readonly RhythmBar[], Map<K, T>>();
  return (bars, key) => {
    const kept = known.get(bars) ?? new Map<K, T>();
    known.set(bars, kept);
    if (!kept.has(key)) kept.set(key, of(bars, key));
    return kept.get(key)!;
  };
}

/** The bars in one meter. */
export const barsIn = once((bars, meter: RhythmMeter): readonly RhythmBar[] => bars.filter((bar) => meterOf(bar) === meter));
/** `AX-3 provisional:` the level a meter comes in at: three and two beats with the quarter rest, 6/8 once its beat, the dotted quarter, is there. */
const METER_FROM: Readonly<Record<RhythmMeter, number>> = { '4/4': 0, '3/4': 4, '2/4': 4, '6/8': 10 };
/** A round needs so many bars that differ: those tapped. */
const FEWEST_IN_METER = 4;

/** `AX-3 provisional:` a bar the books write is drawn this much oftener than one put together from two parts. */
const BOOK_WEIGHT = 3;
/** `AX-3 provisional:` more values than this in one bar make it rarer, by half for each: the level's own value is what is hard. */
const EASY_THINGS = 2;
/** `AX-3 provisional:` the most keys to strike in a bar. */
const MOST_TAPS = 10;
/** A level with fewer bars of its own is not asked alone: a whole note fills just one bar. */
export const FEWEST_BARS = 3;

/** Whether length `i` is struck: no rest, and not held on from the one before. */
export const isStruck = (lengths: readonly RhythmLength[], i: number): boolean => !lengths[i]!.rest && lengths[i - 1]?.tie !== true;

/** A bar's lengths in parts that end at `ends` (ticks); null when a length lies over one of them. */
function partsOf(lengths: readonly RhythmLength[], ends: readonly number[]): RhythmLength[][] | null {
  const parts: RhythmLength[][] = [[]];
  let at = 0;
  for (const l of lengths) {
    if (at === ends[parts.length - 1]) parts.push([]);
    parts.at(-1)!.push(l);
    at += l.ticks;
    if (at > ends[parts.length - 1]!) return null;
  }
  return parts;
}

const untied = (lengths: readonly RhythmLength[]): RhythmLength[] => lengths.map((l, i) => (i === lengths.length - 1 ? { ticks: l.ticks, rest: l.rest } : l));
const lasts = (lengths: readonly RhythmLength[]): number => lengths.reduce((sum, l) => sum + l.ticks, 0);
export const tapsIn = (lengths: readonly RhythmLength[]): number => lengths.filter((_, i) => isStruck(lengths, i)).length;

/** The parts of the books' bars, each once: half bars of 4/4, single beats, and the two halves of 6/8. */
function partsIn(cells: readonly (RhythmCell | HandCell)[]) {
  const twos = new Map<string, RhythmLength[]>(), ones = new Map<string, RhythmLength[]>(), threes = new Map<string, RhythmLength[]>();
  const keep = (into: Map<string, RhythmLength[]>, part: readonly RhythmLength[]) => { const plain = untied(part); into.set(cellIdOf({ num: lasts(plain) / (PPQ / 2), den: 8 }, plain), plain); };
  for (const { meter, lengths } of cells) {
    const name = meterName(meter);
    if (name === '4/4') partsOf(lengths, [2 * PPQ, 4 * PPQ])?.forEach((half) => keep(twos, half));
    else if (name === '2/4') keep(twos, lengths);
    else if (name === '6/8') partsOf(lengths, [1.5 * PPQ, 3 * PPQ])?.forEach((half) => keep(threes, half));
  }
  for (const two of twos.values()) partsOf(two, [PPQ, 2 * PPQ])?.forEach((beat) => keep(ones, beat));
  return { twos: [...twos.values()], ones: [...ones.values()], threes: [...threes.values()] };
}

/** Every bar the trainer may ask, by its name: the books' own, and any two parts of theirs that fill a bar, the middle tied or not. */
export function rhythmBars(cells: readonly (RhythmCell | HandCell)[], ladder: Ladder): RhythmBar[] {
  const out = new Map<string, RhythmBar>();
  const add = (meter: Meter, lengths: readonly RhythmLength[], weight: number) => {
    const id = cellIdOf(meter, lengths), cell = { meter, lengths: [...lengths], id, for: { ladder: ladder.id, level: 1 } }, taps = tapsIn(lengths);
    // a note tied on into the next bar has none to go to, and a bar of rest asks nothing
    if (out.has(id) || taps === 0 || taps > MOST_TAPS || lengths.at(-1)!.tie) return;
    const level = statedDemand(cell, [ladder])[ladder.id] ?? 0;
    if (!Number.isFinite(level) || level === 0) return;
    out.set(id, { id, meter, lengths, level, weight: weight / 2 ** Math.max(0, statedThings(cell).length - EASY_THINGS) });
  };
  for (const { meter, lengths } of cells) if (isAsked(meterName(meter))) add(meter, lengths, BOOK_WEIGHT);
  const join = (meter: Meter, firsts: readonly RhythmLength[][], seconds: readonly RhythmLength[][]) => {
    for (const first of firsts) {
      for (const second of seconds) {
        add(meter, [...first, ...second], 1);
        const last = first.at(-1)!;
        if (!last.rest && !second[0]!.rest) add(meter, [...first.slice(0, -1), { ...last, tie: true }, ...second], 1);
      }
    }
  };
  const { twos, ones, threes } = partsIn(cells);
  // two beats of silence in 3/4 are written as two rests, one for each beat
  const sounding = twos.filter((two) => !two.some((l) => l.rest && l.ticks > PPQ));
  join({ num: 4, den: 4 }, twos, twos);
  join({ num: 3, den: 4 }, sounding, ones);
  join({ num: 3, den: 4 }, ones, sounding);
  join({ num: 2, den: 4 }, ones, ones);
  join({ num: 6, den: 8 }, threes, threes);
  return [...out.values()];
}

/** The levels a round can be about, lowest first: those with bars enough of their own in 4/4, the meter every level is asked in. */
export const askedLevels = (bars: readonly RhythmBar[]): readonly number[] => levelsIn(bars, '4/4');
const levelsIn = once((bars, meter: RhythmMeter): readonly number[] => {
  const common = barsIn(bars, meter);
  return [...new Set(common.map((b) => b.level))].filter((level) => common.filter((b) => b.level === level).length >= FEWEST_BARS).sort((a, b) => a - b);
});

/** The last level below `level` a round asks alone: the bars above it, up to `level`, hold what is new. */
export const levelBefore = (bars: readonly RhythmBar[], level: number): number => Math.max(0, ...askedLevels(bars).filter((l) => l < level));

/** The meters a round about `level` can be in: those that write what is new at it, with bars enough to fill a round. */
export const metersAt = once((bars, level: number): readonly RhythmMeter[] => {
  const since = levelBefore(bars, level);
  return RHYTHM_METERS.filter((meter) => {
    const known = barsIn(bars, meter).filter((b) => b.level <= level);
    return meter === '4/4' || (level >= METER_FROM[meter] && known.length >= FEWEST_IN_METER && known.filter((b) => b.level > since).length >= FEWEST_BARS);
  });
});

/**
 * Whether the values a level adds still hold: each right often enough in its latest answers, of which enough are kept. The newest,
 * as many as the rise reads, are enough: the longer row still has the misses made while the value was learned.
 */
const holds = (ladder: Ladder, record: PracticeRecord, level: number): boolean => thingsAt(ladder, level).flatMap((thing) => itemOfThing(thing) ?? []).every((item) => [LEVEL_RISE.newAnswers, RHYTHM_TRAINER.holdsOver].some((answers) => {
  const { asked, right } = latestAnswers(record, item, answers);
  return asked >= HOLDS_LEAST && right >= RHYTHM_TRAINER.holdsAt * asked;
}));

/**
 * The level a round is about (rule 9): the first above the student's level on the ladder (`from`) that the answers do not pass; at
 * the top, the last. The bars of a level no round asks alone come along in the next. From `last`, the level asked before, it only
 * goes on: a level passed once is not tested anew by the rise's strict line, which one slip on an old value would miss. Where an
 * old value no longer holds, the round is one level back, never from the top to the first.
 */
export function levelToAsk(bars: readonly RhythmBar[], ladder: Ladder, record: PracticeRecord, from: number, last = 0): number {
  const levels = askedLevels(bars), next = (since: number) => levels.find((level) => level > from && level >= since && !passesLevel(ladder, record, level)) ?? levels.at(-1)!;
  if (levels.some((level) => level > from && level < last && !holds(ladder, record, level))) return Math.max(levels.find((level) => level > from)!, levelBefore(bars, last));
  return next(last);
}

/** What a level adds, by the finders' names ("note eighth", "tie"). */
export const thingsAt = (ladder: Ladder, level: number): string[] => [...levelsByThing(ladder)].flatMap(([thing, at]) => (at === level ? [thing] : []));

/** The lesson that tells a value (ft_1_39), by the finders' names. */
const LESSON_OF: Readonly<Record<string, string>> = {
  'note quarter': 'note-values', 'note half': 'note-values', 'note whole': 'note-values', 'rest quarter': 'rests', 'rest half': 'rests',
  'note dottedHalf': 'dotted-notes', 'note eighth': 'eighth-notes', tie: 'ties', 'note dottedQuarter': 'dotted-notes',
  'note sixteenth': 'sixteenth-notes', 'note dottedEighth': 'sixteenth-notes', syncopation: 'syncopation', triplet: 'triplets',
};

/** The lesson on what is new at a level; null: none is written. */
export const lessonAt = (ladder: Ladder, level: number): string | null => thingsAt(ladder, level).flatMap((thing) => LESSON_OF[thing] ?? [])[0] ?? null;
