/**
 * Rhythm in a lesson (ft_1_39 slice 4): bars written as text, "4 4 2 | r4 4 2." (1, 2, 4, 8, 16 a whole note to a sixteenth, 8t a triplet eighth, a dot
 * or two after it, `r` before a rest, `~` after a note tied to the next). They are of 4/4, or from a "3/4:" (or 2/4, 2/2, 6/8, 9/8, 12/8) before
 * a bar on of that meter. "4 ^ 2 4 + 2" has a pick-up before its first measure, and its last is short by as much. `+` joins measures into one bar asked whole, and a tie may cross from one into the next; in the ones in brackets,
 * "4 4 4 4 + (4 4 4 4)", the click is silent. A "swing:" or an "even:" before a bar says how its eighths go from there on, and "4 4 4 // 4. 4." has the left hand's bar after the right one's. The file also makes the questions they are for the rhythm trainer's own judge
 * (`RhythmRun`, ft_1_78). A bar is asked whole and answered whole. Pure: no DOM, no engine. Never saved.
 */
import { inMeterNotes, isCompound, meterName, METERS, PPQ, ticksPerBar, type Meter } from '../chart/time';
import { askBar, barChart, BAR_HANDS, COMMON_TIME, isStruck, TAP_MIDI, twoHands, type BarHand, type RhythmBar, type RhythmLength, type RhythmQuestion } from '../rhythm';
import { Random } from '../random';
import { cellIdOf, TRIPLET_EIGHTH } from '../templates';
import type { LessonItem } from './lesson';

const WHOLE = 4 * PPQ;
/** How its eighths are played and its meter before a bar, its pick-up, and the bar. */
const WRITTEN = /^\s*(?:(swing|even):)?\s*(?:(\d+\/\d+):)?(?:([^^]*)\^)?(.*)$/s;
/** One measure, in brackets where its click is silent. */
const MEASURE = /^(\()?([^()]*)(\))?$/;
/** Measures that may be joined in one bar: what stands on one staff with its lanes under it. */
const MOST_MEASURES = 4;
const TOKEN = /^(r?)(16|8t|8|4|2|1)(\.{0,2})(~?)$/;

/** One bar of a rhythm: its lengths, its meter where it is not 4/4, the ticks of its pick-up, and how many of its measures have the click where not all do. */
export interface WrittenBar {
  readonly lengths: readonly RhythmLength[];
  readonly meter?: Meter;
  readonly pickup?: number;
  readonly clicked?: number;
  /** Whether its eighths swing, or are to be even where others swing. */
  readonly feel?: 'swing' | 'even';
  /** The left hand's own lengths at the same time; `lengths` are then the right hand's. */
  readonly left?: readonly RhythmLength[];
}

/** The lengths of one measure as written; `from`, where in its measure a pick-up starts. */
function measureLengths(text: string, measure: string, meter: Meter, from = 0): RhythmLength[] {
  const lengths = measure.trim().split(/\s+/).map((token): RhythmLength => {
    const [, rest, value, dot, tie] = TOKEN.exec(token) ?? [];
    if (value === undefined || (rest && tie) || (value === '8t' && dot)) throw new Error(`rhythm "${text}": ${token || 'an empty bar'} is no length`);
    const ticks = value === '8t' ? TRIPLET_EIGHTH : (WHOLE / Number(value)) * [1, 1.5, 1.75][dot!.length]!;
    return { ticks, rest: rest === 'r', ...(tie ? { tie: true as const } : {}) };
  });
  // three triplet eighths fill one beat, from its start; a compound meter has threes of its own
  if (isCompound(meter) && lengths.some((l) => l.ticks === TRIPLET_EIGHTH)) throw new Error(`rhythm "${text}": a triplet in ${meterName(meter)}`);
  let at = from;
  lengths.forEach((l, i) => {
    const three = at % PPQ !== 0 || lengths.slice(i, i + 3).filter((o) => o.ticks === TRIPLET_EIGHTH).length === 3;
    if (l.ticks === TRIPLET_EIGHTH && ((at % PPQ) % TRIPLET_EIGHTH !== 0 || !three)) throw new Error(`rhythm "${text}": a triplet of ${measure.trim()} is not three`);
    at += l.ticks;
  });
  return lengths;
}

/** What a bar with a pick-up cannot have too: a silent click, or a feel to tell, as the swing would start off the beat and the judge counts from the bar's start. */
const besidePickup = (silent: boolean, feel: WrittenBar['feel']): string | null => (silent ? 'a silent click' : feel ? 'a feel to tell' : null);

/** The bars of a rhythm as written; throws, naming it, for a length it does not know, a measure that does not fill its meter, or a bar with nothing to strike. */
export function parseRhythm(text: string): WrittenBar[] {
  let meter = COMMON_TIME, feel: WrittenBar['feel'];
  return text.split('|').map((written) => {
    const [, played, named, before, whole] = WRITTEN.exec(written)!, [part, left, more] = whole!.split('//');
    feel = (played as WrittenBar['feel']) ?? feel;
    const wrong = (what: string) => new Error(`rhythm "${text}": the bar ${written.trim()} ${what}`);
    if (named !== undefined) {
      const known = METERS.find((m) => meterName(m) === named);
      if (!known) throw wrong('is of no meter the game reads');
      meter = known;
    }
    const ticksOf = (lengths: readonly RhythmLength[]) => lengths.reduce((sum, l) => sum + l.ticks, 0), full = ticksPerBar(meter);
    const pickup = before === undefined ? 0 : ticksOf(measureLengths(text, before, meter)), lead = before === undefined ? [] : measureLengths(text, before, meter, full - pickup);
    if (pickup >= full) throw wrong('has a pick-up as long as a measure');
    if (more !== undefined || (left !== undefined && (pickup > 0 || /[+()]/.test(whole!)))) throw wrong('has more for two hands than a measure each');
    const under = left === undefined ? null : measureLengths(text, left, meter);
    if (under && (ticksOf(under) !== full || under.some((l) => l.tie) || !under.some((l) => !l.rest))) throw wrong('has a left hand that cannot be asked');
    const parts = part!.split('+');
    const measures = parts.map((measure, i) => {
      const [, open, inner, close] = MEASURE.exec(measure.trim()) ?? [];
      if (inner === undefined || (open === undefined) !== (close === undefined)) throw wrong('has a bracket alone');
      const lengths = measureLengths(text, inner, meter), ticks = full - (i === parts.length - 1 ? pickup : 0);
      if (ticksOf(lengths) !== ticks) throw wrong(`has a measure that is not of ${inMeterNotes(ticks, meter)}`);
      return { lengths, silent: open !== undefined };
    });
    if (measures.length + (pickup > 0 ? 1 : 0) > MOST_MEASURES) throw wrong(`is of more than ${MOST_MEASURES} measures`);
    const lengths = [...lead, ...measures.flatMap((m) => m.lengths)], clicked = measures.filter((m) => !m.silent).length;
    // the click is what the student goes on from: it comes first, and does not come back
    if (clicked === 0 || measures.some((m, i) => m.silent !== i >= clicked)) throw wrong('is silent before its click');
    const besides = pickup > 0 ? besidePickup(clicked < measures.length, feel) : null;
    if (besides) throw wrong(`has a pick-up and ${besides}`);
    if (lengths.at(-1)!.tie || lengths.some((l, i) => l.tie && lengths[i + 1]!.rest) || !lengths.some((_, i) => isStruck(lengths, i))) throw wrong('cannot be asked');
    return { lengths, ...(meterName(meter) === meterName(COMMON_TIME) ? {} : { meter }), ...(pickup > 0 ? { pickup } : {}), ...(clicked === measures.length ? {} : { clicked }), ...(feel ? { feel } : {}), ...(under ? { left: under } : {}) };
  });
}

/** Whether a text is a rhythm `parseRhythm` reads. */
export function isRhythm(text: string): boolean {
  try {
    return parseRhythm(text).length > 0;
  } catch {
    return false;
  }
}

/** How many keys a bar asks: a rest none, a tie one for both its notes. */
export const strikesIn = (lengths: readonly RhythmLength[]): number => lengths.filter((_, i) => isStruck(lengths, i)).length;

/** How many keys a bar asks of both hands. */
const keysIn = ({ lengths, left = [] }: WrittenBar): number => strikesIn(lengths) + strikesIn(left);

/** Whether a rhythm has a key for each of `notes`, no more and no fewer: a teacher may have changed the notes and not the rhythm. */
export const strikes = (text: string, notes: readonly number[]): boolean => parseRhythm(text).reduce((sum, bar) => sum + keysIn(bar), 0) === notes.length;

/** A rhythm's bars as items, one each: `notes` in turn on their staff to be played with the bar's lengths (of two hands the right one's first), or with none the bar tapped on any key. */
export function rhythmItems(text: string, notes: readonly number[] | null = null): LessonItem[] {
  let at = 0;
  return parseRhythm(text).map((bar) => {
    const count = keysIn(bar);
    const keys = notes ? notes.slice(at, at + count) : Array.from({ length: count }, () => TAP_MIDI);
    at += count;
    return { shown: keys, answer: keys, rhythm: { ...bar, tapped: notes === null } };
  });
}

/** The question an item asks at `beats` a minute, whatever note its meter's beat is, for the rhythm trainer's judge and its picture: heard first (`hear`), tapped, or played with its notes. */
export function rhythmQuestion(item: LessonItem, beats: number, heard = false): RhythmQuestion {
  const { tapped, meter = COMMON_TIME, left, ...written } = item.rhythm!;
  const bar: RhythmBar = { ...written, meter, id: cellIdOf(meter, written.lengths), level: 1, weight: 1 };
  if (left) {
    const bars = { RH: bar, LH: { ...bar, lengths: left, id: cellIdOf(meter, left) } }, count = strikesIn(bar.lengths);
    const own = (hand: BarHand) => barChart(bars[hand], hand, beats, hand === 'RH' ? item.answer.slice(0, count) : item.answer.slice(count));
    return twoHands(tapped || heard ? (heard ? 'hear' : 'read') : 'play', bars, BAR_HANDS[0], beats, { RH: [], LH: [] }, Random.derive('lesson', bar.id), tapped || heard ? undefined : own);
  }
  if (tapped || heard) return askBar(heard ? 'hear' : 'read', bar, 'RH', beats, [], Random.derive('lesson', bar.id));
  return { step: 'play', bar, hand: 'RH', chart: barChart(bar, 'RH', beats, item.answer) };
}
