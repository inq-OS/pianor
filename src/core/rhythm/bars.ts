/**
 * The rhythm trainer's bars (ft_1_78 rule 2): the bars of 4/4 the old books write (core_21's rhythm cells), and their halves put
 * together anew, each with the level of the values ladder (core_22) that its hardest value needs. Pure.
 */
import { PPQ, type Meter } from '../chart';
import { levelsByThing, passesLevel, type Ladder } from '../concepts';
import { cellIdOf, statedDemand, statedThings, type HandCell, type RhythmCell } from '../templates';
import type { PracticeRecord } from '../trainer/noteBook';

export type RhythmLength = RhythmCell['lengths'][number];

/** A bar of rhythm: its name (the cell's), its lengths, the level it needs, and how likely it is drawn beside the others. */
export interface RhythmBar {
  readonly id: string;
  /** The meter of its measures; 4/4 when left out, as in every bar the trainer draws. */
  readonly meter?: Meter;
  /** The ticks of a pick-up before its first whole measure; its last measure is then short by as many. */
  readonly pickup?: number;
  /** Of several measures asked as one, how many still have their click; every one when left out. */
  readonly clicked?: number;
  readonly lengths: readonly RhythmLength[];
  readonly level: number;
  readonly weight: number;
}

export const COMMON_TIME: Meter = { num: 4, den: 4 };
const METER = COMMON_TIME;
const BAR = 4 * PPQ;
const HALF = BAR / 2;
/** `AX-3 provisional:` a bar the books write is drawn this much oftener than one put together from two halves. */
const BOOK_WEIGHT = 3;
/** `AX-3 provisional:` more values than this in one bar make it rarer, by half for each: the level's own value is what is hard. */
const EASY_THINGS = 2;
/** `AX-3 provisional:` the most keys to strike in a bar. */
const MOST_TAPS = 10;
/** A level with fewer bars of its own is not asked alone: a whole note fills just one bar. */
export const FEWEST_BARS = 3;

/** Whether length `i` is struck: no rest, and not held on from the one before. */
export const isStruck = (lengths: readonly RhythmLength[], i: number): boolean => !lengths[i]!.rest && lengths[i - 1]?.tie !== true;

/** The halves of a bar's lengths; null when a length lies over the middle. */
function halvesOf(lengths: readonly RhythmLength[]): [RhythmLength[], RhythmLength[]] | null {
  let at = 0;
  for (let i = 0; i < lengths.length; i++) {
    at += lengths[i]!.ticks;
    if (at === HALF) return [lengths.slice(0, i + 1), lengths.slice(i + 1)];
    if (at > HALF) return null;
  }
  return null;
}

const untied = (lengths: readonly RhythmLength[]): RhythmLength[] => lengths.map((l, i) => (i === lengths.length - 1 ? { ticks: l.ticks, rest: l.rest } : l));

/** Every bar of 4/4 the trainer may ask, by its name: the books' own, and any two halves of theirs put together, the middle tied or not. */
export function rhythmBars(cells: readonly (RhythmCell | HandCell)[], ladder: Ladder): RhythmBar[] {
  const out = new Map<string, RhythmBar>();
  const add = (lengths: readonly RhythmLength[], weight: number) => {
    const cell = { meter: METER, lengths: [...lengths] }, id = cellIdOf(METER, lengths);
    const taps = lengths.filter((_, i) => isStruck(lengths, i)).length;
    // a note tied on into the next bar has none to go to, and a bar of rest asks nothing
    if (out.has(id) || taps === 0 || taps > MOST_TAPS || lengths.at(-1)!.tie) return;
    const level = statedDemand({ ...cell, id, for: { ladder: ladder.id, level: 1 } }, [ladder])[ladder.id] ?? 0;
    if (!Number.isFinite(level) || level === 0) return;
    const things = statedThings({ ...cell, id, for: { ladder: ladder.id, level: 1 } }).length;
    out.set(id, { id, lengths, level, weight: weight / 2 ** Math.max(0, things - EASY_THINGS) });
  };
  const halves = new Map<string, RhythmLength[]>();
  const keep = (half: readonly RhythmLength[]) => { const plain = untied(half); halves.set(cellIdOf(METER, plain), plain); };
  for (const { meter, lengths } of cells) {
    if (meter.num === 4 && meter.den === 4) {
      add(lengths, BOOK_WEIGHT);
      halvesOf(lengths)?.forEach(keep);
    } else if (meter.num === 2 && meter.den === 4) keep(lengths);
  }
  for (const first of halves.values()) {
    for (const second of halves.values()) {
      add([...first, ...second], 1);
      const last = first.at(-1)!;
      if (!last.rest && !second[0]!.rest) add([...first.slice(0, -1), { ...last, tie: true }, ...second], 1);
    }
  }
  return [...out.values()];
}

/** The levels a round can be about, lowest first: those with bars enough of their own. */
export function askedLevels(bars: readonly RhythmBar[]): number[] {
  return [...new Set(bars.map((b) => b.level))].filter((level) => bars.filter((b) => b.level === level).length >= FEWEST_BARS).sort((a, b) => a - b);
}

/**
 * The level a round is about (rule 9): the first the student does not have yet, by their level on the ladder and, past a level no
 * round asks alone, by the answers themselves; at the top, the last. The bars of those left out come along in the next.
 */
export function levelToAsk(bars: readonly RhythmBar[], ladder: Ladder, record: PracticeRecord, from: number): number {
  const levels = askedLevels(bars);
  return levels.find((level) => level > from && !passesLevel(ladder, record, level)) ?? levels.at(-1)!;
}

/** What a level adds, by the finders' names ("note eighth", "tie"). */
export const thingsAt = (ladder: Ladder, level: number): string[] => [...levelsByThing(ladder)].flatMap(([thing, at]) => (at === level ? [thing] : []));
