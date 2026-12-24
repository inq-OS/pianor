/**
 * Rhythm in a lesson (ft_1_39 slice 4): bars written as text, "4 4 2 | r4 4 2." (1, 2, 4, 8, 16 a whole note to a sixteenth, 8t a triplet eighth, a dot
 * after it, `r` before a rest, `~` after a note tied to the next). They are of 4/4, or from a "3/4:" or "2/4:" before a bar on of that
 * meter. `+` joins measures into one bar asked whole, and a tie may cross from one into the next; in the ones in brackets,
 * "4 4 4 4 + (4 4 4 4)", the click is silent. The file also makes the questions they are for the rhythm trainer's own judge
 * (`RhythmRun`, ft_1_78). A bar is asked whole and answered whole. Pure: no DOM, no engine. Never saved.
 */
import { PPQ } from '../chart/time';
import { askBar, barChart, isStruck, TAP_MIDI, type RhythmBar, type RhythmLength, type RhythmQuestion } from '../rhythm';
import { Random } from '../random';
import { cellIdOf, TRIPLET_EIGHTH } from '../templates';
import type { LessonItem } from './lesson';

const WHOLE = 4 * PPQ;
/** A meter before a bar, and the bar. */
const METER = /^\s*(?:([234])\/4:)?(.*)$/s;
/** One measure, in brackets where its click is silent. */
const MEASURE = /^(\()?([^()]*)(\))?$/;
/** Measures that may be joined in one bar: what stands on one staff with its lanes under it. */
const MOST_MEASURES = 4;
const TOKEN = /^(r?)(16|8t|8|4|2|1)(\.?)(~?)$/;

/** One bar of a rhythm: its lengths, the beats of a measure where they are not four, and how many of its measures have the click where not all do. */
export interface WrittenBar {
  readonly lengths: readonly RhythmLength[];
  readonly beats?: number;
  readonly clicked?: number;
}

/** The lengths of one measure as written. */
function measureLengths(text: string, measure: string): RhythmLength[] {
  const lengths = measure.trim().split(/\s+/).map((token): RhythmLength => {
    const [, rest, value, dot, tie] = TOKEN.exec(token) ?? [];
    if (value === undefined || (rest && tie) || (value === '8t' && dot)) throw new Error(`rhythm "${text}": ${token || 'an empty bar'} is no length`);
    const ticks = value === '8t' ? TRIPLET_EIGHTH : (WHOLE / Number(value)) * (dot ? 1.5 : 1);
    return { ticks, rest: rest === 'r', ...(tie ? { tie: true as const } : {}) };
  });
  // three triplet eighths fill one beat, from its start
  let at = 0;
  lengths.forEach((l, i) => {
    const three = at % PPQ !== 0 || lengths.slice(i, i + 3).filter((o) => o.ticks === TRIPLET_EIGHTH).length === 3;
    if (l.ticks === TRIPLET_EIGHTH && ((at % PPQ) % TRIPLET_EIGHTH !== 0 || !three)) throw new Error(`rhythm "${text}": a triplet of ${measure.trim()} is not three`);
    at += l.ticks;
  });
  return lengths;
}

/** The bars of a rhythm as written; throws, naming it, for a length it does not know, a measure that does not fill its meter, or a bar with nothing to strike. */
export function parseRhythm(text: string): WrittenBar[] {
  let beats = 4;
  return text.split('|').map((written) => {
    const [, num, part] = METER.exec(written)!;
    if (num !== undefined) beats = Number(num);
    const wrong = (what: string) => new Error(`rhythm "${text}": the bar ${part!.trim()} ${what}`);
    const measures = part!.split('+').map((measure) => {
      const [, open, inner, close] = MEASURE.exec(measure.trim()) ?? [];
      if (inner === undefined || (open === undefined) !== (close === undefined)) throw wrong('has a bracket alone');
      const lengths = measureLengths(text, inner);
      if (lengths.reduce((sum, l) => sum + l.ticks, 0) !== beats * PPQ) throw wrong(`is not of ${beats} beats`);
      return { lengths, silent: open !== undefined };
    });
    if (measures.length > MOST_MEASURES) throw wrong(`is of more than ${MOST_MEASURES} measures`);
    const lengths = measures.flatMap((m) => m.lengths), clicked = measures.filter((m) => !m.silent).length;
    // the click is what the student goes on from: it comes first, and does not come back
    if (clicked === 0 || measures.some((m, i) => m.silent !== i >= clicked)) throw wrong('is silent before its click');
    if (lengths.at(-1)!.tie || lengths.some((l, i) => l.tie && lengths[i + 1]!.rest) || !lengths.some((_, i) => isStruck(lengths, i))) throw wrong('cannot be asked');
    return { lengths, ...(beats === 4 ? {} : { beats }), ...(clicked === measures.length ? {} : { clicked }) };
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

/** Whether a rhythm has a key for each of `notes`, no more and no fewer: a teacher may have changed the notes and not the rhythm. */
export const strikes = (text: string, notes: readonly number[]): boolean => parseRhythm(text).reduce((sum, bar) => sum + strikesIn(bar.lengths), 0) === notes.length;

/** A rhythm's bars as items, one each: `notes` in turn on their staff to be played with the bar's lengths, or with none the bar tapped on any key. */
export function rhythmItems(text: string, notes: readonly number[] | null = null): LessonItem[] {
  let at = 0;
  return parseRhythm(text).map((bar) => {
    const count = strikesIn(bar.lengths);
    const keys = notes ? notes.slice(at, at + count) : Array.from({ length: count }, () => TAP_MIDI);
    at += count;
    return { shown: keys, answer: keys, rhythm: { ...bar, tapped: notes === null } };
  });
}

/** The question an item asks at `bpm`, for the rhythm trainer's judge and its picture: heard first (`hear`), tapped, or played with its notes. */
export function rhythmQuestion(item: LessonItem, bpm: number, heard = false): RhythmQuestion {
  const { lengths, tapped, beats, clicked } = item.rhythm!, meter = { num: beats ?? 4, den: 4 };
  const bar: RhythmBar = { id: cellIdOf(meter, lengths), meter, lengths, level: 1, weight: 1, ...(clicked === undefined ? {} : { clicked }) };
  if (tapped || heard) return askBar(heard ? 'hear' : 'read', bar, 'RH', bpm, [], Random.derive('lesson', bar.id));
  return { step: 'play', bar, hand: 'RH', chart: barChart(bar, 'RH', bpm, item.answer) };
}
