/**
 * Rhythm in a lesson (ft_1_39 slice 4): bars written as text, "4 4 2 | r4 4 2." (1, 2, 4, 8, 16, 32 a whole note to a thirty-second, 8t a triplet eighth, 8d one of two eighths in the time of three, 16q and 16s one of five or six sixteenths in the time of four, a dot
 * or two after it, `r` before a rest, `~` after a note tied to the next). They are of 4/4, or from a "3/4:" (or 2/4, 2/2, 6/8, 9/8, 12/8, 5/4, 5/8, 7/8, with its groups named "2+3/4", and "cut:" for 2/2 under its sign) before
 * a bar on of that meter. "4 ^ 2 4 + 2" has a pick-up before its first measure, and its last is short by as much. "%" is the measure before it once more, written with the sign of a repeated bar, and whole measures of rest one after another are written as one. `+` joins measures into one bar asked whole, and a tie may cross from one into the next; in the ones in brackets,
 * "4 4 4 4 + (4 4 4 4)", the click is silent. A "swing:" or an "even:" before a bar says how its eighths go from there on, and "4 4 4 // 4. 4." has the left hand's bar after the right one's. The file also makes the questions they are for the rhythm trainer's own judge
 * (`RhythmRun`, ft_1_78). A bar is asked whole and answered whole. Pure: no DOM, no engine. Never saved.
 */
import { groupedMeter, inMeterNotes, isCompound, meterName, METER_SIGNS, METERS, MS_PER_MINUTE, PPQ, pulseTicks, ticksPerBar, type Meter } from '../chart/time';
import { askBar, barChart, BAR_HANDS, COMMON_TIME, isStruck, TAP_MIDI, twoHands, type BarHand, type RhythmBar, type RhythmLength, type RhythmQuestion } from '../rhythm';
import { Random } from '../random';
import { cellIdOf, TRIPLET_EIGHTH } from '../templates';
import type { LessonItem } from './lesson';

const WHOLE = 4 * PPQ;
/** How its eighths are played and its meter before a bar, its pick-up, and the bar. */
const WRITTEN = /^\s*(?:(swing|even):)?\s*(?:(\d+(?:\+\d+)*\/\d+|cut):)?(?:([^^]*)\^)?(.*)$/s;
/** One measure, in brackets where its click is silent. */
const MEASURE = /^(\()?([^()]*)(\))?$/;
/** Measures that may be joined in one bar: what stands on one staff with its lanes under it. */
const MOST_MEASURES = 4;
const TOKEN = /^(r?)(8t|8d|16q|16s|32|16|8|4|2|1)(\.{0,2})(~?)$/;
/** The notes that share a beat otherwise than its meter divides it, by their token: how many ticks each has, and how many stand in the time of how many (the beat of a compound meter has three eighths). */
const TUPLETS = {
  '8t': { ticks: TRIPLET_EIGHTH, group: [3, 2], compound: false, name: 'triplet' },
  '8d': { ticks: 360, group: [2, 3], compound: true, name: 'duplet' },
  '16q': { ticks: 96, group: [5, 4], compound: false, name: 'quintuplet' },
  '16s': { ticks: 80, group: [6, 4], compound: false, name: 'sextuplet' },
} as const;
type TupletToken = keyof typeof TUPLETS;
const isTuplet = (value: string | undefined): value is TupletToken => value !== undefined && value in TUPLETS;

/** One bar of a rhythm: its lengths, its meter where it is not 4/4, the ticks of its pick-up, and how many of its measures have the click where not all do. */
export interface WrittenBar {
  readonly lengths: readonly RhythmLength[];
  readonly meter?: Meter;
  readonly pickup?: number;
  readonly clicked?: number;
  /** Its measures, from 0, written with the sign of a repeated bar. */
  readonly again?: readonly number[];
  /** Whether its eighths swing, or are to be even where others swing. */
  readonly feel?: 'swing' | 'even';
  /** The left hand's own lengths at the same time; `lengths` are then the right hand's. */
  readonly left?: readonly RhythmLength[];
  /** The measures, from 0, that a new meter starts at, and that meter; its beat is the first one's. */
  readonly changes?: readonly { readonly measure: number; readonly meter: Meter }[];
}

/** The lengths of one measure as written; `from`, where in its measure a pick-up starts. */
function measureLengths(text: string, measure: string, meter: Meter, from = 0): RhythmLength[] {
  const wrong = (what: string) => new Error(`rhythm "${text}": ${what}`), tokens = measure.trim().split(/\s+/);
  const lengths = tokens.map((token): RhythmLength => {
    const [, rest, value, dot, tie] = TOKEN.exec(token) ?? [];
    if (value === undefined || (rest && tie) || (isTuplet(value) && dot)) throw wrong(`${token || 'an empty bar'} is no length`);
    const tuplet = isTuplet(value) ? TUPLETS[value] : null, ticks = tuplet?.ticks ?? (WHOLE / Number(value)) * [1, 1.5, 1.75][dot!.length]!;
    return { ticks, ...(tuplet && value !== '8t' ? { tuplet: tuplet.group } : {}), rest: rest === 'r', ...(tie ? { tie: true as const } : {}) };
  });
  // a tuplet fills one beat, from its start
  let at = from, left = 0;
  tokens.forEach((token, i) => {
    const value = TOKEN.exec(token)![2];
    if (isTuplet(value)) {
      const { group: [count], compound, name } = TUPLETS[value];
      if (isCompound(meter) !== compound) throw wrong(`a ${name} in ${meterName(meter)}`);
      if (left === 0 && at % pulseTicks(meter) === 0 && tokens.slice(i, i + count).filter((other) => TOKEN.exec(other)![2] === value).length === count) left = count;
      if (left === 0) throw wrong(`a ${name} of ${measure.trim()} is not ${count}`);
      left -= 1;
    }
    at += lengths[i]!.ticks;
  });
  return lengths;
}

/** What a bar with a pick-up cannot have too: a silent click, or a feel to tell, as the swing would start off the beat and the judge counts from the bar's start. */
const besidePickup = (silent: boolean, feel: WrittenBar['feel']): string | null => (silent ? 'a silent click' : feel ? 'a feel to tell' : null);

/** The meter of "7/8", or with its groups named "3+2+2/8"; undefined for one the game does not read. */
function meterNamed(name: string): Meter | undefined {
  if (name === 'cut') return METER_SIGNS.find(({ meter }) => meter.sign === 'cut')?.meter;
  const [groups, den] = name.split('/'), counts = groups!.split('+').map(Number), num = counts.reduce((sum, n) => sum + n, 0);
  const known = METERS.find((m) => m.num === num && m.den === Number(den));
  return counts.some((n) => n < 1) ? undefined : known && counts.length > 1 ? groupedMeter(counts, known.den) : known;
}
/** Which measures, from 0, are written as "%", the one before once more, and all of them written out. */
const writtenOut = (parts: readonly string[]): { again: number[]; parts: string[] } => ({
  again: parts.flatMap((part, i) => (part.trim() === '%' ? [i] : [])),
  parts: parts.map((_, i) => parts.slice(0, i + 1).filter((part) => part.trim() !== '%').at(-1) ?? ''),
});

const ticksOf = (lengths: readonly RhythmLength[]): number => lengths.reduce((sum, l) => sum + l.ticks, 0);

/** One measure of `text` as written, which must fill `ticks`; in brackets its click is silent. */
function writtenMeasure(text: string, measure: string, meter: Meter, ticks: number, wrong: (what: string) => Error): { lengths: RhythmLength[]; silent: boolean } {
  const [, open, inner, close] = MEASURE.exec(measure.trim()) ?? [];
  if (inner === undefined || (open === undefined) !== (close === undefined)) throw wrong('has a bracket alone');
  const lengths = measureLengths(text, inner, meter);
  if (ticksOf(lengths) !== ticks) throw wrong(`has a measure that is not of ${inMeterNotes(ticks, meter)}`);
  return { lengths, silent: open !== undefined };
}

/** The notes before a bar's first measure and how long they are; none without `before`. */
function pickupOf(text: string, before: string | undefined, meter: Meter): { pickup: number; lead: RhythmLength[] } {
  if (before === undefined) return { pickup: 0, lead: [] };
  const pickup = ticksOf(measureLengths(text, before, meter));
  return { pickup, lead: measureLengths(text, before, meter, ticksPerBar(meter) - pickup) };
}
const canSwing = (meter: Meter): boolean => meter.den < 8 && !isCompound(meter);
const isOneMeasure = (written: string, pickup: number): boolean => pickup === 0 && !/[+()]/.test(written);
const isLeftHand = (lengths: readonly RhythmLength[]): boolean => !lengths.some((l) => l.tie) && lengths.some((l) => !l.rest);
/** Whether a bar can be asked: something to strike, and each tie to a note after it. */
const isAskable = (lengths: readonly RhythmLength[]): boolean => !lengths.at(-1)!.tie && !lengths.some((l, i) => l.tie && lengths[i + 1]!.rest) && lengths.some((_, i) => isStruck(lengths, i));

const isClickFirst = (measures: readonly { silent: boolean }[]): boolean => !measures[0]!.silent && !measures.some((m, i) => !m.silent && measures[i - 1]?.silent);

/** Each measure without the new meter written before it ("3/4: 4 4 4"), and the meter it is in; undefined for a meter the game does not read or whose beat is another. */
function inMeters(parts: readonly string[], first: Meter): { text: string; meter: Meter }[] | undefined {
  let meter: Meter | undefined = first;
  const out = parts.map((part) => {
    const [, named, text] = /^\s*(?:(\d+\/\d+):)?(.*)$/s.exec(part)!;
    if (named !== undefined && meter) meter = named.endsWith('/4') && first.den === 4 ? meterNamed(named) : undefined;
    return { text: text!, meter };
  });
  return out.every((part): part is { text: string; meter: Meter } => part.meter !== undefined) ? out : undefined;
}
/** The measures where the meter is another than in the one before. */
const changesOf = (measures: readonly { meter: Meter }[]): NonNullable<WrittenBar['changes']> => measures.flatMap(({ meter }, measure) => (measure > 0 && meterName(measures[measure - 1]!.meter) !== meterName(meter) ? [{ measure, meter }] : []));

/** The measures of a bar's right hand, which of them are written as repeated, how many have their click, and where the meter changes. */
function measuresWritten(text: string, part: string, first: Meter, bar: { pickup: number; isPlain: boolean; feel: WrittenBar['feel'] }, wrong: (what: string) => Error) {
  const { again, parts } = writtenOut(part.split('+')), each = inMeters(parts, first);
  if (again.length > 0 && (again[0] === 0 || !bar.isPlain)) throw wrong('repeats no measure');
  if (!each) throw wrong('changes to a meter the game does not read, or of another beat');
  const measures = each.map((measure, i) => writtenMeasure(text, measure.text, measure.meter, ticksPerBar(measure.meter) - (i === parts.length - 1 ? bar.pickup : 0), wrong));
  if (measures.length + (bar.pickup > 0 ? 1 : 0) > MOST_MEASURES) throw wrong(`is of more than ${MOST_MEASURES} measures`);
  // the click is what the student goes on from: it comes first, and does not come back
  if (!isClickFirst(measures)) throw wrong('is silent before its click');
  const clicked = measures.filter((m) => !m.silent).length, changes = changesOf(each);
  if (changes.length > 0 && (!bar.isPlain || bar.feel || clicked < measures.length)) throw wrong('changes its meter beside a pick-up, a left hand, a feel or a silent click');
  return { measures, again, changes, clicked };
}

/** The bars of a rhythm as written; throws, naming it, for a length it does not know, a measure that does not fill its meter, or a bar with nothing to strike. */
export function parseRhythm(text: string): WrittenBar[] {
  let meter = COMMON_TIME, feel: WrittenBar['feel'];
  return text.split('|').map((written) => {
    const [, played, named, before, whole] = WRITTEN.exec(written)!, [part, left, more] = whole!.split('//');
    feel = (played as WrittenBar['feel']) ?? feel;
    const wrong = (what: string) => new Error(`rhythm "${text}": the bar ${written.trim()} ${what}`);
    if (named !== undefined) {
      const known = meterNamed(named);
      if (!known) throw wrong('is of no meter the game reads');
      meter = known;
    }
    if (!canSwing(meter) && feel === 'swing') throw wrong('has no eighths to swing');
    const full = ticksPerBar(meter);
    const { pickup, lead } = pickupOf(text, before, meter);
    if (pickup >= full) throw wrong('has a pick-up as long as a measure');
    if (more !== undefined || (left !== undefined && !isOneMeasure(whole!, pickup))) throw wrong('has more for two hands than a measure each');
    const under = left === undefined ? null : measureLengths(text, left, meter);
    if (under && !(ticksOf(under) === full && isLeftHand(under))) throw wrong('has a left hand that cannot be asked');
    const { measures, again, changes, clicked } = measuresWritten(text, part!, meter, { pickup, isPlain: pickup === 0 && left === undefined, feel }, wrong);
    const lengths = [...lead, ...measures.flatMap((m) => m.lengths)];
    const besides = pickup > 0 ? besidePickup(clicked < measures.length, feel) : null;
    if (besides) throw wrong(`has a pick-up and ${besides}`);
    if (!isAskable(lengths)) throw wrong('cannot be asked');
    return { lengths, ...(meterName(meter) === meterName(COMMON_TIME) ? {} : { meter }), ...(pickup > 0 ? { pickup } : {}), ...(clicked === measures.length ? {} : { clicked }), ...(again.length > 0 ? { again } : {}), ...(feel ? { feel } : {}), ...(under ? { left: under } : {}), ...(changes.length > 0 ? { changes } : {}) };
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

/** `AX-3 provisional:` a rhythm's quickest notes are asked no closer than this (ms), so one hand can still tap them: a sixteenth and longer as slow as the rhythm trainer's first ones, what is quicker still a little closer, or its beat would be too slow to feel. */
const QUICKEST_MS = { sixteenth: 250, quicker: 180 } as const;
/** The beats a minute a rhythm is asked at: `beats`, twice as many where a beat is an eighth alone (3/8, 5/8, 7/8), and fewer where its notes would come too fast. */
export function beatsFor({ rhythm }: Pick<LessonItem, 'rhythm'>, beats: number): number {
  const { lengths = [], left = [], meter = COMMON_TIME } = rhythm ?? {}, pulse = pulseTicks(meter), quickest = Math.min(...[...lengths, ...left].filter((l) => !l.rest).map((l) => l.ticks));
  const apart = quickest < PPQ / 4 ? QUICKEST_MS.quicker : QUICKEST_MS.sixteenth;
  return Math.min(pulse < PPQ ? 2 * beats : beats, Math.floor((MS_PER_MINUTE * quickest) / (apart * pulse)));
}

/** A question whose chart writes the measures `again` with the sign of a repeated bar, and measures of one whole rest in a row as one long rest. */
function shortened(question: RhythmQuestion, again: readonly number[]): RhythmQuestion {
  const { chart } = question, silent = chart.bars.map((bar) => !chart.notes.some((n) => n.tick >= bar.startTick && n.tick < bar.endTick) && chart.rests.some((r) => r.tick === bar.startTick && r.dur === bar.endTick - bar.startTick));
  const restRuns = silent.flatMap((is, i) => { const end = silent.indexOf(false, i), to = (end < 0 ? silent.length : end) - 1; return is && !silent[i - 1] && to > i ? [{ startBar: i, endBar: to }] : []; });
  if (again.length === 0 && restRuns.length === 0) return question;
  return { ...question, chart: { ...chart, ...(again.length > 0 ? { barRepeats: again.map((bar) => ({ track: chart.tracks[0]!.id, bar })) } : {}), ...(restRuns.length > 0 ? { restRuns } : {}) } };
}

/** The question an item asks at `beats` a minute, whatever note its meter's beat is, for the rhythm trainer's judge and its picture: heard first (`hear`), tapped, or played with its notes. */
export function rhythmQuestion(item: LessonItem, beats: number, heard = false): RhythmQuestion {
  const { tapped, meter = COMMON_TIME, left, again = [], ...written } = item.rhythm!;
  const bar: RhythmBar = { ...written, meter, id: cellIdOf(meter, written.lengths), level: 1, weight: 1 };
  if (left) {
    const bars = { RH: bar, LH: { ...bar, lengths: left, id: cellIdOf(meter, left) } }, count = strikesIn(bar.lengths);
    const own = (hand: BarHand) => barChart(bars[hand], hand, beats, hand === 'RH' ? item.answer.slice(0, count) : item.answer.slice(count));
    return twoHands(tapped || heard ? (heard ? 'hear' : 'read') : 'play', bars, BAR_HANDS[0], beats, { RH: [], LH: [] }, Random.derive('lesson', bar.id), tapped || heard ? undefined : own);
  }
  if (tapped || heard) return shortened(askBar(heard ? 'hear' : 'read', bar, 'RH', beats, [], Random.derive('lesson', bar.id)), again);
  return shortened({ step: 'play', bar, hand: 'RH', chart: barChart(bar, 'RH', beats, item.answer) }, again);
}
