/**
 * A chart as the ABC text of a game piece (ft_Y_04 slice 2, the game importer): everything the game's ABC subset
 * (docs/authoring/au02-abc-subset.md) can hold comes over note for note, so `piece:build` gives the same notes back. Pure.
 *
 * The notes are never changed in silence. What the subset cannot hold in the notes themselves (a tuplet other than an
 * eighth or quarter triplet, a third voice in one hand, a key change inside a bar) refuses the piece, with the bar and beat of every place, so a person
 * can fix the score; nothing is written then. A mark the subset cannot hold where it stands (an ornament on a chord, a
 * tie with no note after it, a slur across a repeat sign) is left out with a warning that says where. Each bar of a hand
 * is one line of chords when it can be (two voices that move together are that hand's chords); where its voices move
 * apart, the upper voice is voice 1 and the others voice 2 (`&`, d164). A key change at a bar line is a `K:` line in every
 * voice (core_09.AC56). One key in both voices is played as a piano plays it: struck once and held for the longer note,
 * let go when it is struck again; a short bar inside the piece (a section's pick-up, the half of a bar split at a repeat
 * sign) is written as a whole bar with rests; each with a warning (ft_Y_04.AC31).
 */
import { bpmAt, tempoMapWith, wordKind } from '../chart/words.ts';
import { METERS, PPQ, isCompound, meterAt, meterName, meterText, pulseTicks, pulsesPerBar, ticksPerBar, type Meter } from '../chart/time.ts';
import { misfitBars, partedBars, printedNumbers } from '../chart/shortBars.ts';
import { printedAccidentals, type KeyEntry } from '../chart/key.ts';
import { abcPitch, type Clef } from '../chart/pitch.ts';
import { MAX_GRACE_GROUP, type Chart, type ChartNote, type ChartTuplet } from '../chart/schema.ts';
import { slidesTo } from '../chart/glissando.ts';
import { foldLeaning } from '../chart/leaning.ts';
import { fillsTuplet, startsTuplet, tupletOf } from '../chart/tuplets.ts';
import { chordSymbols, isChordSymbol } from '../chart/chordSymbols.ts';
import { isOctaveLine } from '../chart/octaveLines.ts';
import { isPedal } from '../chart/pedal.ts';
import { ABC_BREATH, ABC_HAND_SLUR, isHairpin, SPAN_DECORATION, type Direction, type Hairpin } from '../chart/directions.ts';
import { ORNAMENT_DECORATION } from '../chart/ornaments.ts';
import { ARTICULATION_DECORATION, isPortato, sortedMarks } from '../chart/articulations.ts';
import { drawnRestRuns, repeatedBars, type BarRepeat, type RestRun } from '../chart/barSigns.ts';
import { abcRoadSign, atBarStart, roadTick, type RoadMark } from '../chart/roadMap.ts';
import { abcBarLine } from '../editor/repeats.ts';
import { abcKey } from '../editor/key.ts';
import { cleanTitle } from '../editor/abc.ts';
import { beatOf, problemLabel, type ImportProblem } from '../editor/fromChart.ts';
import type { EditorHand } from '../editor/model.ts';

export interface ChartAbcOptions {
  /** The title to write; the chart's title when absent. */
  title?: string;
  /** Which track each hand plays, when the score has more than one part for a hand. */
  tracks?: Partial<Record<EditorHand, string>>;
  /**
   * Keep the rest of the piece when a bar cannot be written (a machine reading's misread bar): that bar of that hand is
   * left as rests and named in `gaps`, for the person to fill. Without it such a bar refuses the piece.
   */
  gaps?: boolean;
}

export type ChartAbcResult =
  | { ok: true; abc: string; hands: EditorHand[]; warnings: string[]; gaps: ImportProblem[] }
  | { ok: false; reason: string; problems: ImportProblem[] };

/** The note and rest lengths the staff draws (core_09.AC37, AC40), as ABC lengths with `L:1/8`. */
const ABC_LENGTHS: ReadonlyMap<number, string> = new Map([
  [PPQ * 6, '12'], [PPQ * 4, '8'], [PPQ * 3, '6'], [PPQ * 2, '4'], [PPQ * 1.5, '3'], [PPQ, '2'],
  [PPQ * 0.75, '3/2'], [PPQ / 2, ''], [PPQ / 4, '/2'],
  // core_09.AC76: double dots, the dotted sixteenth and the thirty-second
  [PPQ * 3.5, '7'], [PPQ * 1.75, '7/2'], [PPQ * 0.875, '7/4'], [PPQ * 0.375, '3/4'], [PPQ / 8, '/4'],
]);
/** Lengths from the longest, for splitting a gap into rests or a long note into tied ones: no double dot or dotted sixteenth. */
const REST_LENGTHS = [...ABC_LENGTHS.keys()].filter((l) => ![PPQ * 3.5, PPQ * 1.75, PPQ * 0.875, PPQ * 0.375].includes(l)).sort((a, b) => b - a);
const THIRTY_SECOND = PPQ / 8;
/** The played length of a note in an eighth or a quarter triplet (au02, d163): three in the time of two. */
const TRIPLET_UNITS = [PPQ / 6, PPQ / 3, (PPQ * 2) / 3];
/** A triplet's note as written with `L:1/8`: an eighth or a quarter. */
const TRIPLET_WRITTEN: ReadonlyMap<number, string> = new Map([[PPQ / 6, '/2'], [PPQ / 3, ''], [(PPQ * 2) / 3, '2']]);
const ACCIDENTALS: Readonly<Record<number, string>> = { [-2]: '__', [-1]: '_', 0: '=', 1: '^', 2: '^^' };
const BARS_PER_LINE = 4;

/** What to call a length the subset cannot write, so the person knows what to look for in the score. */
function lengthProblem(ticks: number): string {
  if (ticks % (PPQ / 16) === 0 && ticks % THIRTY_SECOND !== 0) return 'a note shorter than a thirty-second';
  if (ticks % THIRTY_SECOND !== 0) return 'a tuplet other than a sixteenth, eighth or quarter triplet';
  return `a note of ${ticks / PPQ} beats, which the staff does not draw as one note`;
}

/** One onset of a hand: the notes that start together (lowest first), and what is written around them. */
interface Onset {
  tick: number;
  dur: number;
  bar: number;
  notes: ChartNote[];
  tie: boolean;
  /** The keys of a chord tied on alone (`[C-EG]`, core_09.AC75), when not every key is. */
  tiedKeys?: ReadonlySet<number>;
  /** A tie ends here: the chord is not struck whole, so it is not rolled (core_09.AC95). */
  tiedInto?: true;
  /** The grace note or group before it, in playing order (core_09.AC60). */
  graces?: NonNullable<Chart['graces']>[number][];
  /** The small note of a long appoggiatura before it, which takes its time from it (core_09.AC97). */
  lean?: ChartNote;
  /** A glissando starts or ends here (core_09.AC98), as ABC. */
  slide?: string;
  /** Its ornament sign (core_09.AC66). */
  ornament?: NonNullable<Chart['ornaments']>[number];
  /** The words over it (core_09.AC88). */
  words?: string[];
  /** The clef its staff changes to here (core_09.AC90). */
  clef?: Clef;
  /** The signs of the road before it, inside its bar (core_09.AC115), as ABC. */
  road?: string[];
  /** The chord symbol over it (core_09.AC104). */
  chord?: string;
  /** The pedal going down or coming up at it (core_09.AC100), as ABC. */
  pedal?: string;
  /** The hairpins that start before it and end after it, as ABC (core_09.AC86). */
  spans?: { open: string; close: string };
  opens: boolean;
  closes: boolean;
  /** The triplet it is in (au02, d163): where it starts in the bar as written, and its note's played length. */
  triplet?: Triplet;
  /** The tuplet the score marks that it is in (core_09.AC81), shared by its members. */
  group?: Group;
}

/** A tuplet the chart marks: its ratio, where it starts in the bar as written and how long it plays. */
interface Group {
  start: number;
  span: number;
  actual: number;
  normal: number;
}

interface Triplet {
  start: number;
  unit: number;
}

/** Where each bar of the chart is written: the rests put in front (a pick-up made whole) and its written length. */
interface BarFrame {
  start: number;
  end: number;
  lead: number;
  length: number;
}

interface Frame {
  meter: { num: number; den: number };
  /** A whole bar of each bar's own meter (core_09.AC78). */
  fullOf: number[];
  meterOf: Meter[];
  bars: BarFrame[];
  /** The bar numbers as the score prints them: the pick-up is 0. */
  printed: readonly number[];
  tracks: Map<EditorHand, Chart['tracks'][number]>;
  repeats: NonNullable<Chart['repeats']>;
  /** The signs of the road (core_09.AC91), written in the first hand. */
  roadMap: readonly RoadMark[];
  /** The bars printed as a bar repeat sign and the rests of many bars (core_09.AC93, AC94). */
  barRepeats: readonly BarRepeat[];
  restRuns: readonly RestRun[];
  /** The key each bar changes to, as the `K:` line that starts it. */
  keyChanges: Map<number, string>;
  /** The meter each bar changes to, as the `M:` line that starts it (core_09.AC78). */
  meterChanges: Map<number, string>;
  /** With `gaps`: the bars left as rests, each hand's with why, filled as they are found; else undefined. */
  gaps?: ImportProblem[];
  /** The chart's tuplets and rests, for the tuplets the score marks (core_09.AC81). */
  tuplets: ChartTuplet[];
  rests: Chart['rests'];
  /** Bars longer than the meter, left as rests in every hand (only with `gaps`). */
  overfull: Set<number>;
}

type Place = (hand: EditorHand, bar: number, tick: number, what: string) => ImportProblem;

const handName = (hand: EditorHand) => (hand === 'RH' ? 'right' : 'left');

/** The track each hand plays, or why none can be chosen. */
function pickTracks(chart: Chart, options: ChartAbcOptions, warnings: string[]): Map<EditorHand, Chart['tracks'][number]> | string {
  const withNotes = new Set(chart.notes.map((n) => n.track));
  const picked = new Map<EditorHand, Chart['tracks'][number]>();
  for (const hand of ['RH', 'LH'] as const) {
    const asked = options.tracks?.[hand];
    const candidates = chart.tracks.filter((t) => t.hand === hand && withNotes.has(t.id));
    if (asked !== undefined) {
      const track = chart.tracks.find((t) => t.id === asked && withNotes.has(t.id));
      if (!track) return `there is no part "${asked}" with notes (parts: ${[...withNotes].join(', ')})`;
      picked.set(hand, track);
    } else if (candidates.length > 1) {
      return `more than one part for the ${handName(hand)} hand (${candidates.map((t) => t.id).join(', ')}): choose the one to play`;
    } else if (candidates[0]) picked.set(hand, candidates[0]);
  }
  if (picked.size === 0) return 'no part has notes to play';
  const used = new Set([...picked.values()].map((t) => t.id));
  for (const id of withNotes) if (!used.has(id)) warnings.push(`the part ${id} is left out (only one part for each hand is played)`);
  return picked;
}

/** The latest end of a note in a bar, from the bar's start. */
function latestEnd(notes: readonly ChartNote[], bar: Chart['bars'][number]): number {
  return notes.filter((n) => n.bar === bar.index).reduce((most, n) => Math.max(most, n.tick + n.dur - bar.startTick), 0);
}

/**
 * The written bars. The subset needs whole bars, except a short first bar (a pick-up) when the last bar holds exactly
 * what the pick-up lacks, in the whole piece or in a repeated part (`misfitBars`): a last bar with nothing played past that point is cut to it, a short one filled with rests, and
 * when it is full of notes the pick-up becomes a whole bar with rests in front.
 */
function frameBars(chart: Chart, fullOf: readonly number[], played: readonly ChartNote[], warnings: string[], gaps: boolean): { bars: BarFrame[]; printed: readonly number[]; overfull: Set<number> } | string {
  const bars = chart.bars.map((b) => ({ start: b.startTick, end: b.endTick, lead: 0, length: b.endTick - b.startTick }));
  const n = bars.length;
  const pickup = n > 1 && bars[0]!.length < fullOf[0]! ? bars[0]!.length : 0;
  const printed = printedNumbers(chart);
  const overfull = new Set<number>();
  const misfits = new Set(misfitBars(partedBars(chart)));
  for (const [i, bar] of bars.entries()) {
    const full = fullOf[i]!;
    if (bar.length > full) {
      if (!gaps) return `bar ${printed[i]!} is longer than a ${meterName(meterAt(chart.meterMap, bar.start))} bar`;
      // a misread bar: its notes are left out and it is written as a whole bar of rests (`gaps`)
      overfull.add(i);
      bar.length = full;
      bar.end = bar.start + full;
      continue;
    }
    if (bar.length < full && i > 0 && i < n - 1 && misfits.has(i)) {
      // AX-3 provisional: padded with rests, TODO(R2) in ft_Y_04
      const pickupLike = bar.length * 2 <= full;
      if (pickupLike) bar.lead = full - bar.length;
      warnings.push(`bar ${printed[i]!} is shorter than the others: it is written as a whole bar with rests ${pickupLike ? 'in front' : 'after it'}`);
      bar.length = full;
    }
  }
  // each part has the pick-up and the last bar that make a whole one (core_09.AC116)
  if (n > 1 && !misfits.has(0) && !misfits.has(n - 1) && (pickup > 0 || bars[n - 1]!.length < fullOf[n - 1]!)) return { bars, printed, overfull };
  const last = bars[n - 1]!;
  // with a pick-up the last bar makes up a whole bar of its own meter (core_09.AC78)
  const full = fullOf[n - 1]!;
  const target = full - pickup;
  if (last.length < target) last.length = target;
  else if (last.length > target) {
    if (latestEnd(played, chart.bars[n - 1]!) <= target) last.length = target;
    else {
      bars[0]!.lead = fullOf[0]! - pickup;
      bars[0]!.length = fullOf[0]!;
      warnings.push('the pick-up is written as a whole bar with rests in front, because the last bar is whole');
    }
  }
  return { bars, printed, overfull };
}

function frameOf(chart: Chart, options: ChartAbcOptions, warnings: string[]): Frame | string {
  const meter = chart.meterMap[0]!;
  const names = METERS.map(meterName);
  for (const m of chart.meterMap) if (!names.includes(meterName(m))) return `the meter ${meterName(m)}: the game reads ${names.slice(0, -1).join(', ')} and ${names.at(-1)!}`;
  const tracks = pickTracks(chart, options, warnings);
  if (typeof tracks === 'string') return tracks;
  const ids = new Set([...tracks.values()].map((t) => t.id));
  const meterOf = chart.bars.map((b) => meterAt(chart.meterMap, b.startTick)), fullOf = meterOf.map((m) => ticksPerBar(m));
  const bars = frameBars(chart, fullOf, chart.notes.filter((n) => ids.has(n.track)), warnings, options.gaps ?? false);
  if (typeof bars === 'string') return bars;
  const keyChanges = new Map<number, string>();
  for (const k of chart.keyMap.slice(1)) {
    const bar = chart.bars.findIndex((b) => b.startTick <= k.tick && k.tick < b.endTick);
    if (chart.bars[bar]?.startTick !== k.tick) return `the key changes inside bar ${bars.printed[bar]!}: the game changes key at a bar line`;
    if (bar > 0) keyChanges.set(bar, abcKey(k.fifths, k.mode, k.colour));
  }
  // a meter change at a bar line (core_09.AC78); a chart's meter map holds every change to a bar line
  const meterChanges = new Map<number, string>();
  for (const m of chart.meterMap.slice(1)) {
    const bar = chart.bars.findIndex((b) => b.startTick <= m.tick && m.tick < b.endTick);
    if (chart.bars[bar]?.startTick !== m.tick) return `the meter changes inside bar ${bars.printed[bar]!}: the game changes meter at a bar line`;
    if (bar > 0) meterChanges.set(bar, meterText(m));
  }
  return { meter, fullOf, meterOf, ...bars, tracks, repeats: chart.repeats ?? [], roadMap: chart.roadMap ?? [], barRepeats: repeatedBars(chart), restRuns: drawnRestRuns(chart), keyChanges, meterChanges, ...(options.gaps ? { gaps: [] } : {}), tuplets: chart.tuplets ?? [], rests: chart.rests };
}

/** The written position of a tick in its bar (rests put in front of a pick-up count). */
const offsetIn = (frame: Frame, bar: number, tick: number) => tick - frame.bars[bar]!.start + frame.bars[bar]!.lead;

/** What is said when a group of notes is not one line of chords. */
interface LineWords {
  overlap: string;
  apart: string;
}
const ONE_VOICE: LineWords = {
  overlap: 'a note of one voice starts while the one before still sounds (give the score a second voice there)',
  apart: 'notes of one voice that start together end apart (give the score a second voice there)',
};
const MORE_VOICES: LineWords = { overlap: 'more than two voices in one hand (the game writes two)', apart: 'more than two voices in one hand (the game writes two)' };

/** Some notes of a hand as one line of onsets (notes in unison played once), with the places where they cannot be one. */
function lineOf(notes: readonly ChartNote[], frame: Frame, hand: EditorHand, place: Place, problems: ImportProblem[], words: LineWords): { onsets: Onset[]; unison: boolean } {
  const byTick = new Map<number, ChartNote[]>();
  let unison = false;
  for (const n of notes) {
    const at = byTick.get(n.tick) ?? [];
    const same = at.findIndex((o) => o.midi === n.midi);
    if (same < 0) at.push(n);
    else {
      unison = true;
      const had = at[same]!;
      if (n.dur > had.dur || (n.dur === had.dur && n.tieNext && !had.tieNext)) at[same] = n;
    }
    byTick.set(n.tick, at);
  }
  const onsets: Onset[] = [];
  let soundingUntil = 0;
  for (const tick of [...byTick.keys()].sort((a, b) => a - b)) {
    const at = byTick.get(tick)!.sort((a, b) => a.midi - b.midi);
    const first = at[0]!;
    const problem = (what: string) => problems.push(place(hand, first.bar, tick, what));
    const marked = at.some((n) => ownTuplet(frame, n) !== undefined);
    if (tick < soundingUntil) problem(words.overlap);
    else if (at.some((x) => x.dur !== first.dur)) problem(words.apart);
    else if (marked) {
      if (tick + first.dur > frame.bars[first.bar]!.end) problem('a note across a bar line');
    } else if (!ABC_LENGTHS.has(first.dur) && !TRIPLET_UNITS.includes(first.dur)) problem(lengthProblem(first.dur));
    else if (!TRIPLET_UNITS.includes(first.dur) && offsetIn(frame, first.bar, tick) % THIRTY_SECOND !== 0) problem('a note off the thirty-second grid (after a tuplet)');
    else if (tick + first.dur > frame.bars[first.bar]!.end) problem('a note across a bar line');
    soundingUntil = Math.max(soundingUntil, tick + first.dur);
    onsets.push({ tick, dur: first.dur, bar: first.bar, notes: at, tie: false, opens: false, closes: false });
  }
  groupsOf(onsets, frame, (o, what) => problems.push(place(hand, o.bar, o.tick, what)));
  tripletsOf(onsets, frame, (o, what) => problems.push(place(hand, o.bar, o.tick, what)));
  return { onsets, unison };
}

/** A note of a hand's lines; `home` is the voice the score has it in, when a tie took it to the other one. */
type VoicedNote = ChartNote & { home?: number };

/** The tuplet a note is in. One a tie took from the other voice, where it was in none, is in none here either: it is held past the tuplet of this voice. */
const ownTuplet = (frame: Pick<Frame, 'tuplets'>, n: VoicedNote) =>
  n.home !== undefined && !tupletOf(frame, { ...n, voice: n.home }) ? undefined : tupletOf(frame, n);

/** A played length inside a tuplet of `actual` in the time of `normal`, as written. */
const writtenIn = (g: Pick<Group, 'actual' | 'normal'>, ticks: number) => (ticks * g.actual) / g.normal;

/**
 * The tuplets the chart marks (core_09.AC81), such as a tab's five sixteenths in a beat or a triplet of a quarter and an
 * eighth: each must fill half a beat or whole beats from a beat (half a beat: from an eighth), stay in its bar and hold
 * notes and rests the subset writes at their written length. The onsets are marked with their group; one the subset cannot
 * hold is named.
 */
function groupsOf(onsets: Onset[], frame: Frame, problem: (o: Onset, what: string) => void): void {
  const seen = new Set<ChartTuplet>();
  for (const o of onsets) {
    const t = o.notes.map((n) => ownTuplet(frame, n)).find((x) => x !== undefined);
    if (!t || seen.has(t)) continue;
    seen.add(t);
    const members = onsets.filter((x) => x.notes.some((n) => ownTuplet(frame, n) === t));
    const restAtEnd = frame.rests.find((r) => r.track === t.track && r.voice === t.voice && r.tick === t.endTick);
    const end = Math.max(...members.map((x) => x.tick + x.dur), restAtEnd ? restAtEnd.tick + restAtEnd.dur : 0);
    const start = offsetIn(frame, o.bar, t.startTick);
    const group = { start, span: end - t.startTick, actual: t.actual, normal: t.normal };
    const meter = frame.meterOf[o.bar]!;
    const fits = fillsTuplet(group.span, meter) && startsTuplet(start, group.span, meter) && start + group.span <= frame.bars[o.bar]!.length;
    if (!fits) {
      problem(o, 'a tuplet that does not fill half a beat or whole beats from a beat, or runs past the bar line');
      continue;
    }
    let at = start;
    const odd = members.find((x) => {
      const off = offsetIn(frame, x.bar, x.tick);
      const gap = writtenIn(group, off - at);
      at = off + x.dur;
      return !ABC_LENGTHS.has(writtenIn(group, x.dur)) || !Number.isInteger(gap) || gap % THIRTY_SECOND !== 0;
    });
    if (odd || writtenIn(group, start + group.span - at) % THIRTY_SECOND !== 0) problem(odd ?? o, 'a tuplet note the game cannot write at its length');
    else for (const x of members) x.group = group;
  }
}

/**
 * The eighth and quarter triplets of a line (three in the time of two, au02): each starts on a beat, stays in its bar and
 * holds notes or chords of its one length, rests between them written as rests of that length. The onsets are marked
 * with their triplet; a triplet the subset cannot hold is named.
 */
function tripletsOf(onsets: Onset[], frame: Frame, problem: (o: Onset, what: string) => void): void {
  for (const o of onsets) {
    if (o.triplet || o.group || !TRIPLET_UNITS.includes(o.dur)) continue;
    const at = offsetIn(frame, o.bar, o.tick);
    const span = o.dur * 3;
    const grid = Math.min(PPQ, span);
    const start = [0, 1].map((k) => (Math.floor(at / grid) - k) * grid).find((b) => b >= 0 && at - b < span && (at - b) % o.dur === 0);
    if (start === undefined || start + span > frame.bars[o.bar]!.length) {
      problem(o, 'a triplet that does not start on a beat (a sixteenth triplet: on an eighth) or runs past the bar line');
      continue;
    }
    const triplet = { start, unit: o.dur };
    const inSpan = onsets.filter((x) => x.bar === o.bar && offsetIn(frame, x.bar, x.tick) >= start && offsetIn(frame, x.bar, x.tick) < start + span);
    const odd = inSpan.find((x) => x.dur !== o.dur || (offsetIn(frame, x.bar, x.tick) - start) % o.dur !== 0);
    if (odd) problem(odd, 'a triplet with notes of more than one length');
    else for (const x of inSpan) x.triplet = triplet;
  }
}

/** A hand as written: line 1 in every bar, line 2 (`&`, voice 2) in the bars where its voices move apart. */
interface HandLines {
  one: Onset[];
  two: Onset[];
  split: ReadonlySet<number>;
  /** What is written before the rests of the first line: words (core_09.AC88) and clefs (core_09.AC90). */
  restMarks: { tick: number; mark: string }[];
}

/** The chart voice of the track that sounds highest on average: it is written as voice 1, stems up. */
function upperVoice(notes: readonly ChartNote[]): number {
  const sums = new Map<number, [number, number]>();
  for (const n of notes) {
    const [sum, count] = sums.get(n.voice) ?? [0, 0];
    sums.set(n.voice, [sum + n.midi, count + 1]);
  }
  return [...sums.entries()].sort(([va, [sa, ca]], [vb, [sb, cb]]) => sb / cb - sa / ca || va - vb)[0]?.[0] ?? 1;
}

/** The chart voice that sounds lowest on average. */
function lowerVoice(notes: readonly ChartNote[]): number {
  const sums = new Map<number, [number, number]>();
  for (const n of notes) {
    const [sum, count] = sums.get(n.voice) ?? [0, 0];
    sums.set(n.voice, [sum + n.midi, count + 1]);
  }
  return [...sums.entries()].sort(([va, [sa, ca]], [vb, [sb, cb]]) => sa / ca - sb / cb || vb - va)[0]?.[0] ?? 2;
}

/**
 * A hand's notes as a piano plays them: one key struck by two voices at once is one note, kept in the voice that holds it
 * longest (the other voice rests there), and a held key struck again by another voice is let go when it is struck. The
 * subset refuses one key in both voices (au02), so this is what the student is given to play, each with a warning.
 */
function pianoKeys(notes: readonly ChartNote[], hand: EditorHand, place: Place, warnings: string[]): ChartNote[] {
  const upper = upperVoice(notes);
  const rank = (n: ChartNote) => [n.dur, n.voice === upper ? 1 : 0] as const;
  const kept = new Map<string, ChartNote>();
  const said = new Set<string>();
  const warn = (n: ChartNote, what: string) => {
    if (said.has(what)) return;
    said.add(what);
    warnings.push(problemLabel(place(hand, n.bar, n.tick, what)));
  };
  const alike: ChartNote[] = [];
  for (const n of notes) {
    const key = `${n.tick} ${n.midi}`;
    const had = kept.get(key);
    if (!had) kept.set(key, n);
    else if (had.dur === n.dur) alike.push(n);
    else {
      const [a, b] = [rank(had), rank(n)];
      const keep = b[0] > a[0] || (b[0] === a[0] && b[1] > a[1]) ? n : had;
      const other = keep === n ? had : n;
      kept.set(key, keep.finger === undefined && other.finger !== undefined ? { ...keep, finger: other.finger } : keep);
      warn(n, 'one key struck by both voices at once is written once, in the voice that holds it longer (and more such places)');
    }
  }
  const out = [...kept.values()].sort((a, b) => a.tick - b.tick || a.midi - b.midi);
  const cut = out.map((n) => {
    const again = out.find((o) => o.midi === n.midi && o.voice !== n.voice && o.tick > n.tick && o.tick < n.tick + n.dur);
    if (!again) return n;
    const dur = again.tick - n.tick;
    warn(n, 'a held key struck again by the other voice is let go when it is struck (and more such places)');
    const short: ChartNote = { ...n, dur };
    delete short.tieNext;
    return short;
  });
  // two voices in unison, alike in length: kept both, for the line to play once (or refuse when the voices move apart)
  return [...cut, ...alike.filter((n) => cut.some((k) => k.tick === n.tick && k.midi === n.midi && k.dur === n.dur))].sort((a, b) => a.tick - b.tick || a.voice - b.voice || a.midi - b.midi);
}

/** The note from `tick` for `dur` ticks as a part of a held one: all but the first part carry no mark of their own. */
function partOf(n: ChartNote, tick: number, dur: number): ChartNote {
  const part: ChartNote = { ...n, tick, dur };
  const last = tick + dur === n.tick + n.dur;
  if (tick !== n.tick) for (const mark of ['finger', 'dynamic', 'sudden', 'articulations', 'rolled', 'courtesy'] as const) delete part[mark];
  if (!last) delete part.gliss; // a glissando leaves from the last part
  if (!last) part.tieNext = true;
  return part;
}

/**
 * Notes of a length no one note is written with (two and a half beats, a held key let go early) as tied notes of
 * lengths it is written with, longest first, so the key is still held as long. Lengths off the sixteenth grid are left
 * as they are, for the line to name.
 */
function tiedLengths(notes: readonly ChartNote[]): ChartNote[] {
  return notes.flatMap((n) => {
    if (ABC_LENGTHS.has(n.dur) || TRIPLET_UNITS.includes(n.dur) || n.dur % THIRTY_SECOND !== 0) return [n];
    const parts: ChartNote[] = [];
    for (let at = n.tick, left = n.dur; left > 0; ) {
      const len = REST_LENGTHS.find((l) => l <= left)!;
      parts.push(partOf(n, at, len));
      at += len;
      left -= len;
    }
    return parts;
  });
}

/**
 * The notes of each voice cut wherever another of its notes starts or ends, the parts tied: a chord whose keys are not let go
 * together (one of them is struck again by the other voice) is then chords of one length, and every key is still held as long.
 * Undefined when a voice strikes a key again that it still holds: the strike would be lost in the tie.
 */
function cutWhereApart(notes: readonly ChartNote[]): ChartNote[] | undefined {
  if (notes.some((n) => notes.some((o) => o.midi === n.midi && o.tick > n.tick && o.tick < n.tick + n.dur))) return undefined;
  return tiedLengths(notes.flatMap((n) => {
    const inside = (t: number) => t > n.tick && t < n.tick + n.dur;
    const places = notes.filter((o) => o.voice === n.voice).flatMap((o) => [o.tick, o.tick + o.dur]).filter(inside);
    const cuts = [n.tick, ...[...new Set(places)].sort((a, b) => a - b), n.tick + n.dur];
    return cuts.slice(0, -1).map((at, i) => partOf(n, at, cuts[i + 1]! - at));
  }));
}

/** The places where the two voices of a bar ask what the subset refuses: one key in both, or one line with two signs. */
function clashes(upper: readonly ChartNote[], lower: readonly ChartNote[], hand: EditorHand, place: Place, problems: ImportProblem[]): void {
  const said = new Set<string>();
  const problem = (bar: number, tick: number, what: string) => {
    if (said.has(`${tick} ${what}`)) return;
    said.add(`${tick} ${what}`);
    problems.push(place(hand, bar, tick, what));
  };
  for (const a of upper) {
    for (const b of lower) {
      if (a.midi === b.midi && a.tick < b.tick + b.dur && b.tick < a.tick + a.dur) problem(a.bar, Math.max(a.tick, b.tick), 'one key in both voices at once (it cannot be held and struck again)');
      else if (a.tick === b.tick && a.spelling.step === b.spelling.step && a.spelling.octave === b.spelling.octave && a.spelling.alter !== b.spelling.alter) {
        problem(a.bar, a.tick, 'one line of the staff with two signs at once in the two voices');
      }
    }
  }
}

/** A key both voices strike alike, kept once: in the voice whose copy is tied on, else the upper voice's (pianoKeys). */
function withoutAlike(notes: readonly ChartNote[]): ChartNote[] {
  const kept = new Map<string, ChartNote>();
  for (const n of notes) {
    const key = `${n.tick} ${n.midi} ${n.dur}`;
    const had = kept.get(key);
    if (!had || (n.tieNext && !had.tieNext)) kept.set(key, n);
  }
  return notes.filter((n) => kept.get(`${n.tick} ${n.midi} ${n.dur}`) === n);
}

/**
 * A tie the score draws from one voice to the other (a held key the other voice takes over): the note it ends on is
 * moved to the voice it starts in, since a tie stays in its voice (au02).
 */
function tiesInOneVoice(notes: readonly ChartNote[], hand: EditorHand, place: Place, warnings: string[]): ChartNote[] {
  const out = [...notes].sort((a, b) => a.tick - b.tick || a.midi - b.midi);
  let said = false;
  for (const n of out) {
    if (!n.tieNext) continue;
    const j = out.findIndex((o) => o.midi === n.midi && o.tick === n.tick + n.dur);
    if (j < 0 || out.some((o) => o.midi === n.midi && o.tick === n.tick + n.dur && o.voice === n.voice) || out[j]!.voice === n.voice) continue;
    const moved: VoicedNote = { ...out[j]!, voice: n.voice, home: (out[j]! as VoicedNote).home ?? out[j]!.voice };
    out[j] = moved;
    if (!said) warnings.push(problemLabel(place(hand, moved.bar, moved.tick, 'a note a tie from the other voice ends on is written in the voice the tie starts in (and more such places)')));
    said = true;
  }
  return out;
}

/**
 * A bar's notes packed into two lines, each line a run of notes and chords that end before the next starts: notes of
 * one length struck together stay one chord, each goes to its own line (`lineOfNote`: 0 the upper) when that line is
 * free, else to the other; a note a tie ends on (`tied`) is placed first, so it gets its line. Undefined when the notes need a third line.
 */
function packed2(notes: readonly ChartNote[], lineOfNote: (n: ChartNote) => 0 | 1, tied: (n: ChartNote) => boolean): { hi: ChartNote[]; lo: ChartNote[] } | undefined {
  const groups = new Map<string, ChartNote[]>();
  for (const n of notes) {
    const key = `${n.tick} ${n.dur} ${lineOfNote(n)} ${tied(n) ? 1 : 0}`;
    groups.set(key, [...(groups.get(key) ?? []), n]);
  }
  const top = (g: readonly ChartNote[]) => Math.max(...g.map((n) => n.midi));
  const first = (g: readonly ChartNote[]) => (tied(g[0]!) ? 0 : 1);
  const order = [...groups.values()].sort((a, b) => a[0]!.tick - b[0]!.tick || first(a) - first(b) || top(b) - top(a));
  const lines = [
    { notes: [] as ChartNote[], end: 0, at: -1, dur: 0 },
    { notes: [] as ChartNote[], end: 0, at: -1, dur: 0 },
  ];
  for (const g of order) {
    const { tick, dur } = g[0]!;
    const fits = (l: (typeof lines)[number]) => (l.at === tick && l.dur === dur) || l.end <= tick;
    const own = lineOfNote(g[0]!);
    const line = [lines[own]!, lines[1 - own]!].find(fits);
    if (!line) return undefined;
    line.notes.push(...g);
    line.end = Math.max(line.end, tick + dur);
    line.at = tick;
    line.dur = dur;
  }
  return { hi: lines[0]!.notes, lo: lines[1]!.notes };
}

/**
 * The hand's notes as written, or the places where they cannot be. A bar is one line of chords when it can be; else its
 * upper voice is voice 1 and the others voice 2. A bar tied to or from a bar of two voices by its lower voice is written
 * in two voices too, so the tie stays in its voice.
 */
function handLines(chart: Chart, frame: Frame, hand: EditorHand, place: Place, problems: ImportProblem[], warnings: string[]): HandLines {
  const track = frame.tracks.get(hand)!.id;
  const inFrame = chart.notes.filter((n) => n.track === track && !frame.overfull.has(n.bar));
  const notes = tiesInOneVoice(tiedLengths(pianoKeys(inFrame, hand, place, warnings)), hand, place, warnings);
  const upper = upperVoice(notes);
  const byBar = new Map<number, ChartNote[]>();
  for (const n of notes) byBar.set(n.bar, [...(byBar.get(n.bar) ?? []), n]);
  let sharedAlike = false;
  let repacked = false;
  let tiedOn = false;
  // the line each tie of the bars written so far goes on in, by key and tick: a note packed there continues it
  const tiedLine = new Map<string, 0 | 1>();
  const noteTies = (line: readonly Onset[], at: 0 | 1) => {
    for (const o of line) for (const n of o.notes) if (n.tieNext) tiedLine.set(`${n.midi} ${n.tick + n.dur}`, at);
  };
  const apart = (inBar: readonly ChartNote[], found: ImportProblem[]): { one: Onset[]; two: Onset[] } | undefined => {
    const notes = withoutAlike(inBar);
    if (notes.length < inBar.length) sharedAlike = true;
    const hi = notes.filter((n) => n.voice === upper);
    const lo = notes.filter((n) => n.voice !== upper);
    const asVoices: ImportProblem[] = [];
    const lines = twoLines(hi, lo, new Set(lo.map((n) => n.voice)).size > 1 ? MORE_VOICES : ONE_VOICE, asVoices);
    if (lines) return lines;
    // the score's own voices do not fit two lines (a third voice, a chord of one voice ending apart): the notes are
    // packed into the two lines the game writes, each in its own voice where it fits
    // the bar's highest voice on top and the rest below, or its lowest voice below and the rest on top; a tied note
    // stays in the line its tie comes from
    const top = upperVoice(notes);
    const bottom = lowerVoice(notes);
    const moved = [(n: ChartNote) => n.voice !== top, (n: ChartNote) => n.voice === bottom]
      .map((below) => packed2(notes, (n) => tiedLine.get(`${n.midi} ${n.tick}`) ?? (below(n) ? 1 : 0), (n) => tiedLine.has(`${n.midi} ${n.tick}`)))
      .map((packed) => packed && twoLines(packed.hi, packed.lo, ONE_VOICE, []))
      .find((lines) => lines);
    if (moved) {
      if (!repacked) warnings.push(problemLabel(place(hand, notes[0]!.bar, notes[0]!.tick, 'notes of a third voice, or of one voice ending apart, are written in the other voice (and more such places)')));
      repacked = true;
      return moved;
    }
    // a note the bar before ties on from its other line would lose the tie here
    const tieLost = written.get(notes[0]!.bar - 1)?.two && notes.some((n) => (tiedLine.get(`${n.midi} ${n.tick}`) ?? (n.voice === upper ? 0 : 1)) !== (n.voice === upper ? 0 : 1));
    // a held note already in tied parts (`tiedLengths`) hides a new strike of its key where a part starts
    const struckAgain = inBar.some((n, i) => inBar.some((o, j) => j > i && o.midi === n.midi && o.tick === n.tick && o.voice === n.voice));
    const cut = tieLost || struckAgain ? undefined : cutWhereApart(notes);
    const cutLines = cut && twoLines(cut.filter((n) => n.voice === upper), cut.filter((n) => n.voice !== upper), ONE_VOICE, []);
    if (cutLines) {
      if (!tiedOn) warnings.push(problemLabel(place(hand, notes[0]!.bar, notes[0]!.tick, 'a chord whose notes end apart is written as tied chords (and more such places)')));
      tiedOn = true;
      return cutLines;
    }
    found.push(...asVoices);
    return undefined;
  };
  const twoLines = (hi: ChartNote[], lo: ChartNote[], words: LineWords, found: ImportProblem[]): { one: Onset[]; two: Onset[] } | undefined => {
    const one = lineOf(hi, frame, hand, place, found, ONE_VOICE).onsets;
    const two = lineOf(lo, frame, hand, place, found, words).onsets;
    clashes(hi, lo, hand, place, found);
    return found.length === 0 && two.length > 0 ? { one, two } : undefined;
  };
  const written = new Map<number, { one: Onset[]; two?: Onset[] }>();
  let unison = false;
  for (const [bar, inBar] of byBar) {
    const asOne: ImportProblem[] = [];
    const merged = lineOf(inBar, frame, hand, place, asOne, ONE_VOICE);
    if (asOne.length === 0) {
      written.set(bar, { one: merged.onsets });
      noteTies(merged.onsets, 0);
      unison ||= merged.unison;
      continue;
    }
    const asTwo: ImportProblem[] = [];
    const lines = apart(inBar, asTwo);
    if (lines) {
      written.set(bar, lines);
      noteTies(lines.one, 0);
      noteTies(lines.two, 1);
    } else if (frame.gaps) frame.gaps.push(...asTwo.filter((p, i) => i === asTwo.findIndex((q) => q.bar === p.bar)));
    else problems.push(...asTwo);
  }
  // a tie from a bar of one line into the second line of the next bar, or from a second line into a bar of one line:
  // that bar of one line is written in two too, the tied note in the second line, so the tie stays in its line
  const lineHolding = (lines: { one: Onset[]; two?: Onset[] }, midi: number, tick: number): 0 | 1 | undefined => {
    const holds = (line: readonly Onset[]) => line.some((o) => o.tick === tick && o.notes.some((x) => x.midi === midi));
    return holds(lines.one) ? 0 : lines.two && holds(lines.two) ? 1 : undefined;
  };
  for (let changed = true; changed; ) {
    changed = false;
    for (const n of notes) {
      const here = written.get(n.bar);
      const next = written.get(n.bar + 1);
      const end = n.tick + n.dur;
      if (!n.tieNext || end < frame.bars[n.bar]!.end || !here || !next || !here.two === !next.two) continue;
      const from = lineHolding(here, n.midi, n.tick);
      const to = lineHolding(next, n.midi, end);
      if (from === undefined || to === undefined || from === to) continue;
      const [plain, second] = here.two ? [n.bar + 1, `${n.midi} ${end}`] : [n.bar, `${n.midi} ${n.tick}`];
      const inBar = withoutAlike(byBar.get(plain)!);
      const packed = packed2(inBar, (x) => (`${x.midi} ${x.tick}` === second || x.voice !== upper ? 1 : 0), (x) => `${x.midi} ${x.tick}` === second);
      const lines = packed && twoLines(packed.hi, packed.lo, ONE_VOICE, []);
      if (lines) {
        written.set(plain, lines);
        changed = true;
      }
    }
  }
  if (unison || sharedAlike) warnings.push(`the ${handName(hand)} hand has the same note twice at once (two voices in unison): it is played once`);
  const bars = [...written.keys()].sort((a, b) => a - b);
  return {
    one: bars.flatMap((b) => written.get(b)!.one),
    two: bars.flatMap((b) => written.get(b)!.two ?? []),
    split: new Set(bars.filter((b) => written.get(b)!.two)),
    restMarks: [],
  };
}

/** True when a bar line between bars `from` and `to` (exclusive, inclusive) is a repeat sign. */
function crossesRepeat(frame: Frame, from: number, to: number): boolean {
  for (let b = from + 1; b <= to; b++) if (abcBarLine(frame.repeats, b, frame.bars.length).includes(':')) return true;
  return false;
}

/** Whether a tie out of an onset holds the key `midi` into the next one. */
const heldFrom = (o: Onset, midi: number): boolean => (o.tie ? o.notes.some((n) => n.midi === midi) : o.tiedKeys?.has(midi) === true);

/** Ties, grace notes, ornament signs and slurs where the subset can hold them; the rest left out, each with a warning. */
function placeMarks(chart: Chart, frame: Frame, hand: EditorHand, onsets: Onset[], place: Place, warnings: string[], leans: ReturnType<typeof foldLeaning>['leans']): void {
  const track = frame.tracks.get(hand)!.id;
  const leftOut = (o: Onset, what: string) => warnings.push(problemLabel(place(hand, o.bar, o.tick, what)));
  const indexAt = new Map(onsets.map((o, i) => [o.tick, i]));
  const holds = (i: number | undefined, voice: number): i is number => i !== undefined && onsets[i]!.notes.some((n) => n.voice === voice);
  onsets.forEach((o, i) => {
    if (new Set(o.notes.flatMap((n) => (n.dynamic ? [n.dynamic] : []))).size > 1) leftOut(o, 'a second dynamic on one chord is left out (the first is kept)');
    const tied = o.notes.filter((n) => n.tieNext);
    if (tied.length === 0) return;
    const next = onsets[i + 1];
    const reached = next && next.tick === o.tick + o.dur ? tied.filter((n) => next.notes.some((x) => x.midi === n.midi)) : [];
    if (reached.length < tied.length) leftOut(o, 'a tie with no note of the same pitch after it is left out');
    if (reached.length === 0) return;
    if (crossesRepeat(frame, o.bar, next!.bar)) leftOut(o, 'a tie across a repeat sign is left out');
    else {
      if (reached.length === o.notes.length) o.tie = true;
      else o.tiedKeys = new Set(reached.map((n) => n.midi));
      next!.tiedInto = true;
    }
  });
  for (const g of chart.graces ?? []) {
    const i = indexAt.get(g.tick);
    if (g.track !== track || !holds(i, g.voice)) continue;
    const o = onsets[i]!;
    if (o.graces && o.graces.length >= MAX_GRACE_GROUP) leftOut(o, `a grace note past ${MAX_GRACE_GROUP} on one note is left out`);
    else if (o.tiedInto && o.notes.every((n) => heldFrom(onsets[i - 1]!, n.midi))) leftOut(o, 'a grace note on the second note of a tie is left out');
    else if (o.graces && o.graces[0]!.voice !== g.voice) leftOut(o, "a grace note of the other voice's on the same chord is left out");
    else if (o.graces?.at(-1)?.pitch.midi === g.pitch.midi) leftOut(o, 'a grace note of the pitch of the grace before it is left out');
    else if (isLastGrace(chart, g) && g.pitch.midi === o.notes[0]!.midi) leftOut(o, "a grace note of its main note's pitch is left out");
    else o.graces = [...(o.graces ?? []), g];
  }
  placeOrnaments(chart, track, onsets, (sign) => {
    const i = indexAt.get(sign.tick);
    return holds(i, sign.voice) ? i : undefined;
  }, leftOut);
  const kept: [number, number][] = [];
  const slurs = (chart.slurs ?? []).filter((s) => s.track === track).sort((a, b) => a.startTick - b.startTick);
  for (const s of slurs) {
    const from = indexAt.get(s.startTick);
    const to = indexAt.get(s.endTick);
    if (!holds(from, s.voice) || !holds(to, s.voice) || to <= from) continue;
    const o = onsets[from]!;
    const chords = new Set(onsets.slice(from, to + 1).map((x) => x.notes.map((n) => n.midi).join(',')));
    if (kept.some(([a, b]) => from < b && a < to)) leftOut(o, 'a slur over another slur is left out');
    // the "(" would stand before the small note, where the first slur has not ended yet
    else if (kept.some(([a, b]) => [b === from && o.tick, a === to && s.endTick].some((t) => leans.some((l) => l.track === track && l.voice === s.voice && l.tick === t)))) leftOut(o, 'a slur that meets another on a note with a long appoggiatura is left out');
    else if (crossesRepeat(frame, o.bar, onsets[to]!.bar)) leftOut(o, 'a slur across a repeat sign is left out');
    else if (chords.size < 2 && !isPortato(onsets.slice(from, to + 1).map((x) => x.notes.flatMap((n) => n.articulations ?? [])))) leftOut(o, 'a slur over one pitch is left out (it reads as a tie)');
    else {
      kept.push([from, to]);
      o.opens = true;
      onsets[to]!.closes = true;
    }
  }
}

/** The next tick from `tick` on where a word can stand in a hand's line: the start of a note, or a place in a rest outside a tuplet. */
function wordTick(frame: Frame, onsets: readonly Onset[], tick: number): number | undefined {
  const barAt = frame.bars.findIndex((x) => tick < x.end), at = barAt < 0 ? 0 : tick - frame.bars[barAt]!.start + frame.bars[barAt]!.lead;
  // a tuplet that begins with a rest: a sign stands before it or on its next note, never on a later rest of it
  const led = onsets.find((o) => o.bar === barAt && (o.group ? at > o.group.start && at < o.group.start + o.group.span : o.triplet ? at > o.triplet.start && at < o.triplet.start + 3 * o.triplet.unit : false));
  if (led) return onsets.find((x) => x.tick >= tick)?.tick;
  for (const o of onsets) {
    if (o.tick >= tick) break;
    const inBar = tick - frame.bars[o.bar]!.start + frame.bars[o.bar]!.lead, end = o.group ? o.group.start + o.group.span : o.triplet ? o.triplet.start + 3 * o.triplet.unit : 0;
    if (tick < frame.bars[o.bar]!.end && inBar < end) return onsets.find((x) => x.tick >= tick)?.tick;
    if (o.tick + o.dur > tick) return wordTick(frame, onsets, o.tick + o.dur);
  }
  if (tick >= frame.bars.at(-1)!.end) return undefined;
  const bar = frame.bars.find((x) => tick < x.end)!;
  return (tick - bar.start) % THIRTY_SECOND === 0 ? tick : onsets.find((o) => o.tick > tick)?.tick;
}

const clefField = (clef: Clef): string => `[K:clef=${clef}]`;

/** The clefs a hand's staff changes to (core_09.AC90), each before the note or rest at its place, else before what comes next. */
function placeClefs(chart: Chart, frame: Frame, track: string, lines: HandLines, warnings: string[]): void {
  const all = [...lines.one, ...lines.two];
  for (const change of chart.clefChanges ?? []) {
    if (change.track !== track) continue;
    const tick = all.some((o) => o.tick === change.tick) ? change.tick : wordTick(frame, lines.one, change.tick);
    if (tick !== change.tick) warnings.push(`the change to the ${change.clef} clef ${tick === undefined ? 'after the hand\'s last note left out' : 'moved to the next note'}`);
    if (tick === undefined) continue;
    const o = all.find((x) => x.tick === tick);
    if (o) o.clef = change.clef;
    else lines.restMarks.push({ tick, mark: clefField(change.clef) });
  }
}

/**
 * The words of a hand (core_09.AC88), over the note or the rest at their place, else over what comes next; a tempo word goes in a
 * Q: line. Returns them where they stand now, for the tempo that follows them, and puts those over a rest in `lines`.
 */
function placeWords(chart: Chart, frame: Frame, track: string, lines: HandLines, warnings: string[]): Direction[] {
  const out: Direction[] = [];
  for (const d of chart.directions ?? []) {
    const { kind, startTick, text = '' } = d;
    if (kind !== 'words' || d.track !== track) continue;
    if (wordKind(text) === 'tempo') {
      if (!chart.bars.some((b) => b.startTick === startTick)) warnings.push(`the tempo word "${text}" inside a bar left out`);
      continue;
    }
    const all = [...lines.one, ...lines.two];
    const tick = all.some((o) => o.tick === startTick) ? startTick : wordTick(frame, lines.one, startTick);
    if (tick === undefined) {
      warnings.push(`the words "${text}" after the hand's last note left out`);
      continue;
    }
    if (tick !== startTick) warnings.push(`the words "${text}" moved to the next note`);
    out.push({ ...d, startTick: tick, endTick: tick });
    const o = all.find((x) => x.tick === tick);
    if (o) o.words = [...(o.words ?? []), text];
    else lines.restMarks.push({ tick, mark: `"^${text}"` });
  }
  return out;
}

/**
 * The Q: lines of the piece by bar (core_09.AC88, AC89): the header's, one for each tempo word at a bar line, and one where the
 * tempo changes at a bar line by more than the words before it (`words`, as placed) do. Any other change is left out, with a warning.
 */
function tempoLinesOf(chart: Chart, words: readonly Direction[], warnings: string[]): Map<number, string> {
  const bars = new Map(chart.bars.map((b) => [b.startTick, b.index]));
  const wordAt = new Map((chart.directions ?? []).filter((d) => d.kind === 'words' && bars.has(d.startTick) && wordKind(d.text ?? '') === 'tempo').map((d) => [d.startTick, d.text!]));
  const own = new Map([0, ...wordAt.keys()].map((tick) => [tick, bpmAt(chart.tempoMap, tick)]));
  const mapOf = () => tempoMapWith([...own].sort((a, b) => a[0] - b[0]).map(([tick, bpm]) => ({ tick, bpm })), words, chart.bars, chart.roadMap ? { roadMap: chart.roadMap } : {});
  let map = mapOf(), lost = 0;
  const differs = (tick: number) => Math.abs(bpmAt(map, tick) - bpmAt(chart.tempoMap, tick)) > 0.51;
  // from the start on: a tempo written at a bar line moves all that follows it
  for (const tick of [...new Set([...chart.tempoMap, ...map].map((t) => t.tick).concat([...bars.keys()]))].sort((a, b) => a - b)) {
    if (!differs(tick)) continue;
    if (bars.has(tick) && !own.has(tick)) {
      own.set(tick, bpmAt(chart.tempoMap, tick));
      map = mapOf();
      if (!differs(tick)) continue;
      own.delete(tick);
      map = mapOf();
    }
    if (chart.tempoMap.some((t) => t.tick === tick)) lost++;
  }
  if (lost > 0) warnings.push(`${lost === 1 ? 'a tempo change' : `${lost} tempo changes`} the words and bar lines cannot say left out`);
  return new Map([...own].map(([tick, bpm]) => [bars.get(tick)!, `${wordAt.has(tick) ? `"${wordAt.get(tick)!}" ` : ''}1/4=${Math.max(1, Math.round(bpm))}`]));
}

/** The hairpins of a hand, round the notes of its first line; one that holds no note there or runs into another is left out. */
function placeSpans(chart: Chart, track: string, onsets: Onset[], warnings: string[]): void {
  let free = 0;
  let leftOut = 0;
  for (const d of (chart.directions ?? []).filter((x): x is typeof x & { kind: Hairpin } => x.track === track && isHairpin(x.kind)).sort((a, b) => a.startTick - b.startTick)) {
    const inside = onsets.filter((o) => o.tick >= Math.max(d.startTick, free) && o.tick < d.endTick);
    const first = inside[0], last = inside.at(-1);
    if (!first || !last) {
      leftOut++;
      continue;
    }
    const { open, close } = SPAN_DECORATION[d.kind];
    first.spans = { open, close: first.spans?.close ?? '' };
    last.spans = { open: last.spans?.open ?? '', close };
    free = last.tick + 1;
  }
  if (leftOut > 0) warnings.push(`${leftOut === 1 ? 'a hairpin' : `${leftOut} hairpins`} with no note of the hand's first voice left out`);
}

/** The breath marks (core_09.AC127) before the notes they come after, and the slurs from one hand to the other (core_09.AC126) at their two notes; one with no such note, or that starts in another, is left out. */
function placeBetweenHands(chart: Chart, hands: readonly { track: string; lines: HandLines }[], warnings: string[]): void {
  const mark = (o: Onset, text: string) => (o.spans = { open: `${o.spans?.open ?? ''}${text}`, close: o.spans?.close ?? '' });
  const all = (chart.directions ?? []).filter((d) => d.kind === 'breath' || d.kind === 'handSlur').sort((a, b) => a.startTick - b.startTick);
  let free = 0, slurs = 0, breaths = 0;
  for (const d of all) {
    const own = hands.find((h) => h.track === d.track)?.lines.one ?? [], other = hands.find((h) => h.track !== d.track)?.lines.one ?? [];
    if (d.kind === 'breath') {
      const ends = own.filter((x) => x.tick + x.dur === d.endTick), o = ends.find((x) => x.tick === d.startTick) ?? ends[0];
      // one of each voice at one place is one mark of the hand
      if (o) {
        if (!o.spans?.open.includes(ABC_BREATH)) mark(o, ABC_BREATH);
      }
      else breaths++;
      continue;
    }
    const from = own.find((o) => o.tick === d.startTick), to = other.find((o) => o.tick === d.endTick);
    if (!from || !to || d.startTick < free) slurs++;
    else {
      mark(from, ABC_HAND_SLUR.open);
      mark(to, ABC_HAND_SLUR.close);
      free = d.endTick;
    }
  }
  if (slurs > 0) warnings.push(`${slurs === 1 ? 'a slur' : `${slurs} slurs`} from one hand to the other left out`);
  if (breaths > 0) warnings.push(`${breaths === 1 ? 'a breath mark' : `${breaths} breath marks`} with no note to end left out`);
}

/** The chord symbols (core_09.AC104), each before the note or rest at its place, in its own hand or else in the other; one that falls inside a held note of both is left out. */
function placeChordSymbols(chart: Chart, frame: Frame, hands: readonly { track: string; lines: HandLines }[], warnings: string[]): void {
  let lost = 0;
  for (const { tick, name } of chordSymbols(chart)) {
    const own = chart.directions!.find((d) => isChordSymbol(d) && d.startTick === tick)!.track, inOrder = [...hands].sort((a, b) => Number(b.track === own) - Number(a.track === own));
    const at = inOrder.find(({ lines }) => lines.one.some((o) => o.tick === tick) || wordTick(frame, lines.one, tick) === tick);
    const o = at?.lines.one.find((x) => x.tick === tick);
    if (o) o.chord = name;
    else if (at) at.lines.restMarks.push({ tick, mark: `"${name}"` });
    else lost++;
  }
  if (lost > 0) warnings.push(`${lost === 1 ? 'a chord symbol' : `${lost} chord symbols`} inside a held note or a tuplet's rest left out`);
}

/** The octave lines of a hand (core_09.AC103) round the notes of its first line; one that holds none of them is left out: its notes stand where they sound. */
function placeOctaves(chart: Chart, track: string, onsets: readonly Onset[], warnings: string[]): void {
  let lost = 0;
  for (const d of (chart.directions ?? []).filter(isOctaveLine).filter((x) => x.track === track)) {
    const inside = onsets.filter((o) => o.tick >= d.startTick && o.tick < d.endTick), first = inside[0], last = inside.at(-1);
    if (!first || !last) {
      lost++;
      continue;
    }
    first.spans = { open: `${first.spans?.open ?? ''}!${d.kind}(!`, close: first.spans?.close ?? '' };
    last.spans = { open: last.spans?.open ?? '', close: `${last.spans?.close ?? ''}!${d.kind})!` };
  }
  if (lost > 0) warnings.push(`${lost === 1 ? 'an octave line' : `${lost} octave lines`} with no note of the hand's first voice left out`);
}

/**
 * The pedal a hand writes (core_09.AC100), up and down at the note or rest at its place, else at what comes next; one that is
 * down to the end of the piece needs no end. One left with nothing to hold is left out, with a warning.
 */
function placePedal(chart: Chart, frame: Frame, track: string, lines: HandLines, warnings: string[]): void {
  const marks = new Map<number, string>(), end = frame.bars.at(-1)!.end;
  const placeOf = (tick: number) => (tick >= end ? end : lines.one.some((o) => o.tick === tick) ? tick : wordTick(frame, lines.one, tick) ?? end);
  let moved = 0, lost = 0, free = -1;
  for (const d of (chart.directions ?? []).filter((x) => isPedal(x) && x.track === track).sort((a, b) => a.startTick - b.startTick)) {
    const from = placeOf(d.startTick), to = placeOf(d.endTick);
    if (to <= from || from < free) {
      lost++;
      continue;
    }
    if (from !== d.startTick || to !== d.endTick) moved++;
    marks.set(from, `${marks.get(from) ?? ''}!ped!`);
    if (to < end) marks.set(to, '!ped-up!');
    free = to;
  }
  for (const [tick, mark] of marks) {
    const o = lines.one.find((x) => x.tick === tick);
    if (o) o.pedal = mark;
    else lines.restMarks.push({ tick, mark });
  }
  if (moved > 0) warnings.push(`${moved === 1 ? 'a pedal mark' : `${moved} pedal marks`} moved to the next note`);
  if (lost > 0) warnings.push(`${lost === 1 ? 'a pedal mark' : `${lost} pedal marks`} with no note to hold left out`);
}

/** The small notes of long appoggiaturas on the notes they lean on (core_09.AC97); a warning where the note cannot carry one. */
function placeLeans(leans: ReturnType<typeof foldLeaning>['leans'], onsets: readonly Onset[], warnings: string[]): void {
  let lost = 0;
  for (const { tick, voice, note } of leans) {
    const o = onsets.find((x) => x.tick === tick && x.notes.some((n) => n.voice === voice));
    if (o && o.notes.length === 1 && !o.graces && !o.tiedInto && !o.triplet && !o.group && ABC_LENGTHS.has(note.dur) && note.dur < o.dur) o.lean = note;
    else lost++;
  }
  if (lost > 0) warnings.push(lost === 1 ? 'a long appoggiatura is left out: its note is written plain' : `${lost} long appoggiaturas are left out: their notes are written plain`);
}

/** Glissandos (core_09.AC98) from one single note of the first line right to the next. */
function placeSlides(lines: HandLines, warnings: string[]): void {
  let lost = lines.two.filter((o) => o.notes.some((n) => n.gliss !== undefined)).length;
  lines.one.forEach((o, i) => {
    if (!o.notes.some((n) => n.gliss !== undefined)) return;
    const next = lines.one[i + 1];
    const goes = next && next.tick === o.tick + o.dur && o.notes.length === 1 && next.notes.length === 1 && !o.tie && !o.lean && !next.lean && Math.abs(next.notes[0]!.midi - o.notes[0]!.midi) >= 3 && slidesTo(o.notes[0]!, next.notes[0]!.midi) && !o.slide;
    if (!goes) lost++;
    else {
      o.slide = '!~(!';
      next.slide = '!~)!';
    }
  });
  if (lost > 0) warnings.push(`${lost === 1 ? 'a glissando that does' : `${lost} glissandos that do`} not go from one single note right to the next left out`);
}

/** A slur from a note of voice 1 to one of voice 2 (or back) is left out, with a warning: the subset slurs within a voice. */
function slursAcross(chart: Chart, frame: Frame, hand: EditorHand, lines: HandLines, place: Place, warnings: string[]): void {
  if (lines.split.size === 0) return;
  const track = frame.tracks.get(hand)!.id;
  const lineOfNote = (tick: number, voice: number) => [lines.one, lines.two].findIndex((line) => line.some((o) => o.tick === tick && o.notes.some((n) => n.voice === voice)));
  for (const s of chart.slurs ?? []) {
    if (s.track !== track) continue;
    const from = lineOfNote(s.startTick, s.voice);
    const to = lineOfNote(s.endTick, s.voice);
    if (from >= 0 && to >= 0 && from !== to) {
      const o = [lines.one, lines.two][from]!.find((x) => x.tick === s.startTick)!;
      warnings.push(problemLabel(place(hand, o.bar, o.tick, 'a slur from one voice to the other is left out')));
    }
  }
}

/** Ornament signs (core_09.AC66) on single notes that are not the second note of a tie; the rest left out with a warning. */
function placeOrnaments(
  chart: Chart, track: string, onsets: Onset[], indexOf: (sign: NonNullable<Chart['ornaments']>[number]) => number | undefined, leftOut: (o: Onset, what: string) => void,
): void {
  for (const sign of chart.ornaments ?? []) {
    const i = indexOf(sign);
    if (sign.track !== track || i === undefined) continue;
    const o = onsets[i]!;
    if (o.notes.length > 1) leftOut(o, 'an ornament on a chord is left out');
    else if (onsets[i - 1]?.tie || onsets[i - 1]?.tiedKeys?.has(o.notes[0]!.midi)) leftOut(o, 'an ornament on the second note of a tie is left out');
    else o.ornament = sign;
  }
}

/** No grace of the chart follows `g` on its note: it is the one played right before the note. */
function isLastGrace(chart: Chart, g: NonNullable<Chart['graces']>[number]): boolean {
  const all = chart.graces ?? [];
  return !all.slice(all.indexOf(g) + 1).some((o) => o.track === g.track && o.voice === g.voice && o.tick === g.tick);
}

/** The accidental written before each note, in the order the notes are written (each grace before its note). */
function accidentalsOf(onsets: readonly Onset[], keyMap: readonly KeyEntry[]): string[] {
  const written = onsets.flatMap((o) => [
    ...(o.graces ?? []).map((g) => ({ ...g.pitch.spelling, tick: o.tick, bar: o.bar })),
    ...(o.lean ? [{ ...o.lean.spelling, tick: o.tick, bar: o.bar }] : []),
    ...o.notes.map((n) => ({ ...n.spelling, tick: o.tick, bar: o.bar, tieNext: o.tie || (o.tiedKeys?.has(n.midi) ?? false) })),
  ]);
  return printedAccidentals(written, keyMap).map((a) => (a === null ? '' : ACCIDENTALS[a]!));
}

/** Rests that fill `ticks`, longest first. */
function restsFor(ticks: number): string[] {
  const out: string[] = [];
  let left = ticks;
  while (left >= THIRTY_SECOND) {
    const len = REST_LENGTHS.find((l) => l <= left)!;
    out.push(`z${ABC_LENGTHS.get(len)}`);
    left -= len;
  }
  return out;
}

/**
 * Rests from `from` to `to` in a bar of a compound meter: the beat begun is filled first, then beat by beat, two in one rest
 * only from an odd beat of an even bar, so the eye sees where each beat starts.
 */
function restsByBeat(from: number, to: number, meter: Meter): string[] {
  const beat = pulseTicks(meter), two = pulsesPerBar(meter) % 2 === 0 ? 2 * beat : 0;
  const out: string[] = [];
  for (let at = from; at < to;) {
    const next = two > 0 && at % two === 0 && to - at >= two ? at + two : Math.min(to, (Math.floor(at / beat) + 1) * beat);
    out.push(...restsFor(next - at));
    at = next;
  }
  return out;
}

/** One onset as ABC: dynamic, slur start, grace, articulation marks, ornament sign, fingerings and accidentals, the length, tie and slur end. */
function onsetText(o: Onset, marks: () => string): string {
  let grace = '';
  if (o.graces) grace = `{${o.graces[0]!.slash ? '/' : ''}${o.graces.map((g) => `${marks()}${abcPitch(g.pitch.spelling.step, g.pitch.spelling.octave)}`).join('')}}`;
  if (o.lean) grace = `{${marks()}${abcPitch(o.lean.spelling.step, o.lean.spelling.octave)}${ABC_LENGTHS.get(o.lean.dur) || '1'}}`;
  const sign = o.ornament ? `!${ORNAMENT_DECORATION[o.ornament.kind]}!` : '';
  const art = sortedMarks(o.notes.flatMap((n) => n.articulations ?? [])).map((a) => ARTICULATION_DECORATION[a]).join('');
  const pitches = o.notes.map((n) => `${n.finger === undefined ? '' : `!${n.finger}!`}${n.courtesy ? `!courtesy!${marks() || ACCIDENTALS[n.spelling.alter]!}` : marks()}${abcPitch(n.spelling.step, n.spelling.octave)}${o.tiedKeys?.has(n.midi) ? '-' : ''}`);
  const loud = o.notes.find((n) => n.dynamic ?? n.sudden);
  const dynamic = loud?.dynamic ?? loud?.sudden;
  const roll = o.notes.length > 1 && o.notes.some((n) => n.rolled) && !o.tiedInto ? '!arpeggio!' : '';
  const body = pitches.length > 1 ? `[${pitches.join('')}]` : pitches[0]!;
  return `${(o.road ?? []).join('')}${o.clef ? clefField(o.clef) : ''}${o.chord ? `"${o.chord}"` : ''}${(o.words ?? []).map((w) => `"^${w}"`).join('')}${o.pedal ?? ''}${o.spans?.open ?? ''}${dynamic ? `!${dynamic}!` : ''}${o.opens ? '(' : ''}${grace}${art}${sign}${roll}${o.slide ?? ''}${body}${ABC_LENGTHS.get(o.dur) ?? TRIPLET_WRITTEN.get(o.dur)}${o.tie ? '-' : ''}${o.closes ? ')' : ''}${o.spans?.close ?? ''}`;
}

/** One line of a hand in bar `b`: its onsets with rests in every gap, filling the bar. */
function barText(frame: Frame, b: number, inBar: readonly Onset[], marks: () => string, before: HandLines['restMarks'] = []): string {
  const bar = frame.bars[b]!;
  const tokens: string[] = [];
  const meter = frame.meterOf[b]!;
  const said = before.filter((w) => w.tick >= bar.start && w.tick < bar.end).map((w) => ({ at: offsetIn(frame, b, w.tick), mark: w.mark }));
  // the rests from one place of the bar to another, with what is written before them
  const restsTo = (from: number, to: number) => {
    const cuts = [...new Set([from, ...said.map((w) => w.at).filter((w) => w >= from && w < to), to])].sort((x, y) => x - y);
    return cuts.slice(0, -1).flatMap((cut, i) => [...said.filter((w) => w.at === cut && cut < to).map((w) => w.mark), ...(isCompound(meter) && meter.den !== 8 ? restsByBeat(cut, cuts[i + 1]!, meter) : restsFor(cuts[i + 1]! - cut))]);
  };
  // what is written over the rest a tuplet begins with stands before the tuplet
  const marksOnRest = (first: Onset, start: number) => (offsetIn(frame, b, first.tick) > start ? said.filter((w) => w.at === start).map((w) => w.mark) : []);
  let at = 0;
  for (const o of inBar) {
    const start = offsetIn(frame, b, o.tick);
    if (start < at) continue;
    const g = o.group;
    if (g) {
      const members = inBar.filter((x) => x.group === g);
      const tokens2: string[] = [];
      let inside = g.start;
      for (const x of members) {
        const off = offsetIn(frame, b, x.tick);
        tokens2.push(...restsFor(writtenIn(g, off - inside)), onsetText({ ...x, dur: writtenIn(g, x.dur) }, marks));
        inside = off + x.dur;
      }
      tokens2.push(...restsFor(writtenIn(g, g.start + g.span - inside)));
      const plain = g.actual === 3 && g.normal === 2 && tokens2.length === 3;
      tokens.push(...restsTo(at, g.start), ...marksOnRest(members[0]!, g.start), `${plain ? '(3' : `(${g.actual}:${g.normal}:${tokens2.length}`}${tokens2.join(' ')}`);
      at = g.start + g.span;
      continue;
    }
    const t = o.triplet;
    if (t) {
      const slots = [0, 1, 2].map((k) => {
        const x = inBar.find((y) => offsetIn(frame, b, y.tick) === t.start + k * t.unit);
        return x ? onsetText(x, marks) : `z${TRIPLET_WRITTEN.get(t.unit)}`;
      });
      tokens.push(...restsTo(at, t.start), ...marksOnRest(o, t.start), `(3${slots.join('')}`);
      at = t.start + t.unit * 3;
      continue;
    }
    tokens.push(...restsTo(at, start), onsetText(o, marks));
    at = start + o.dur;
  }
  tokens.push(...restsTo(at, bar.length));
  return tokens.join(' ');
}

/** The signs of the road inside a bar (core_09.AC115), in the first hand: each before the note or the rest at its place. */
function placeRoadSigns(chart: Chart, lines: HandLines): void {
  for (const sign of chart.roadMap ?? []) {
    if (sign.upbeat === undefined) continue;
    const tick = roadTick(sign, chart.bars), mark = abcRoadSign(sign.sign), o = lines.one.find((x) => x.tick === tick);
    if (o) o.road = [...(o.road ?? []), mark];
    else lines.restMarks.push({ tick, mark });
  }
}

/** The signs of the road (core_09.AC91) round the text of bar `b`: the segno and the coda before its notes, the others after them. */
function withRoadSigns(roadMap: Frame['roadMap'], b: number, text: string): string {
  const signs = (starts: boolean) => roadMap.filter((s) => s.bar === b && s.upbeat === undefined && atBarStart(s.sign) === starts).map((s) => abcRoadSign(s.sign));
  return [...signs(true), text, ...signs(false)].join(' ');
}

/** Whether a sign of the road stands where a printed bar is cut in two: both hands write it, as each says why its bar is short (core_09.AC116). */
const cutAt = ({ bars, fullOf }: Frame, { sign, bar, upbeat }: RoadMark): boolean =>
  upbeat === undefined && [bar, atBarStart(sign) ? bar - 1 : bar + 1].some((b) => bars[b] !== undefined && bars[b].length < fullOf[b]!);

/** The rests of many bars a hand writes as one `Z4`, by their first bar: whole rests alone, with no tempo or sign of the road among them. */
function restRunsOf(frame: Frame, bars: readonly string[], tempoLines: ReadonlyMap<number, string>): Map<number, number> {
  const alone = ({ startBar, endBar }: RestRun) => bars.slice(startBar, endBar + 1).every((text, i) => text === 'Z' && (i === 0 || !tempoLines.has(startBar + i)))
    && !frame.roadMap.some((s) => s.bar >= startBar && s.bar <= endBar);
  return new Map(frame.restRuns.filter(alone).map((r) => [r.startBar, r.endBar - r.startBar + 1]));
}

function voiceText(frame: Frame, hand: EditorHand, lines: HandLines, keyMap: readonly KeyEntry[], tempoLines: ReadonlyMap<number, string>, roadMap: Frame['roadMap']): string {
  const counter = (onsets: readonly Onset[]) => {
    const accidentals = accidentalsOf(onsets, keyMap);
    let next = 0;
    return () => accidentals[next++]!;
  };
  const marksOne = counter(lines.one);
  const marksTwo = counter(lines.two);
  const bars = frame.bars.map((bar, b) => {
    const one = lines.one.filter((o) => o.bar === b);
    if (lines.split.has(b)) return `${barText(frame, b, one, marksOne, lines.restMarks)} & ${barText(frame, b, lines.two.filter((o) => o.bar === b), marksTwo)}`;
    if (one.length === 0 && bar.length === frame.fullOf[b] && bar.lead === 0 && !lines.restMarks.some((w) => w.tick >= bar.start && w.tick < bar.end)) return 'Z';
    return barText(frame, b, one, marksOne, lines.restMarks);
  });
  const n = bars.length;
  const parts: string[] = [];
  const runs = restRunsOf(frame, bars, tempoLines);
  // a bar left to fill in is no longer like the one before
  const similes = new Set((frame.gaps ?? []).length > 0 ? [] : frame.barRepeats.filter((r) => r.track === frame.tracks.get(hand)!.id).map((r) => r.bar));
  let within = 0;
  bars.forEach((notes, b) => {
    if (b < within) return;
    const run = runs.get(b);
    if (run !== undefined) within = b + run;
    const text = withRoadSigns(roadMap, b, run === undefined ? `${similes.has(b) ? '!simile! ' : ''}${notes}` : `Z${run}`);
    const line = abcBarLine(frame.repeats, b, n);
    const key = frame.keyChanges.get(b);
    const meter = frame.meterChanges.get(b);
    const tempo = b === 0 ? undefined : tempoLines.get(b);
    const fields = `${tempo === undefined ? '' : `Q:${tempo}\n`}${meter === undefined ? '' : `M:${meter}\n`}${key === undefined ? '' : `K:${key}\n`}`;
    if (fields !== '') parts.push(`${line}\n${fields}`, `${text} `);
    else parts.push(b > 0 && b % BARS_PER_LINE === 0 ? `${line}\n` : line === '' ? '' : `${line} `, `${text} `);
  });
  return `${parts.join('')}${abcBarLine(frame.repeats, n, n)}`;
}

/** The chart as the ABC text of a game piece, or why it cannot be one and every place to fix in the score. */
export function chartToAbc(source: Chart, options: ChartAbcOptions = {}): ChartAbcResult {
  const { chart, leans } = foldLeaning(source);
  const warnings: string[] = [];
  const frame = frameOf(chart, options, warnings);
  if (typeof frame === 'string') return { ok: false, reason: frame, problems: [] };
  const place: Place = (hand, bar, tick, what) => ({ bar: frame.printed[bar]!, beat: beatOf(offsetIn(frame, bar, tick) - frame.bars[bar]!.lead), hand, what });
  const problems: ImportProblem[] = [];
  const hands = (['RH', 'LH'] as const).filter((h) => frame.tracks.has(h));
  const written = new Map(hands.map((h) => [h, handLines(chart, frame, h, place, problems, warnings)]));
  const gaps = frame.gaps ?? [];
  for (const bar of frame.overfull) for (const hand of hands) gaps.push({ bar: frame.printed[bar]!, beat: 1, hand, what: `the bar is longer than a ${meterName(meterAt(chart.meterMap, chart.bars[bar]!.startTick))} bar` });
  gaps.sort((a, b) => a.bar - b.bar || Number(a.hand === 'LH') - Number(b.hand === 'LH'));
  for (const gap of gaps) warnings.push(`${problemLabel(gap)}: the bar is left as rests to fill`);
  if (problems.length > 0) {
    const count = problems.length === 1 ? 'one place' : `${problems.length} places`;
    return { ok: false, reason: `${count} the game cannot write yet`, problems: problems.sort((a, b) => a.bar - b.bar || a.beat - b.beat) };
  }
  const words: Direction[] = [];
  for (const hand of hands) {
    const lines = written.get(hand)!;
    placeMarks(chart, frame, hand, lines.one, place, warnings, leans);
    placeLeans(leans.filter((l) => l.track === frame.tracks.get(hand)!.id), [...lines.one, ...lines.two], warnings);
    placeSlides(lines, warnings);
    placeSpans(chart, frame.tracks.get(hand)!.id, lines.one, warnings);
    placeOctaves(chart, frame.tracks.get(hand)!.id, lines.one, warnings);
    placePedal(chart, frame, frame.tracks.get(hand)!.id, lines, warnings);
    placeClefs(chart, frame, frame.tracks.get(hand)!.id, lines, warnings);
    words.push(...placeWords(chart, frame, frame.tracks.get(hand)!.id, lines, warnings));
    placeMarks(chart, frame, hand, lines.two, place, warnings, leans);
    slursAcross(chart, frame, hand, lines, place, warnings);
  }
  placeRoadSigns(chart, written.get(hands[0]!)!);
  placeChordSymbols(chart, frame, hands.map((hand) => ({ track: frame.tracks.get(hand)!.id, lines: written.get(hand)! })), warnings);
  placeBetweenHands(chart, hands.map((hand) => ({ track: frame.tracks.get(hand)!.id, lines: written.get(hand)! })), warnings);
  const tempoLines = tempoLinesOf(chart, words, warnings);
  const key = chart.keyMap[0]!;
  const lines = [
    'X:1', `T:${cleanTitle(options.title ?? chart.title)}`, `M:${meterText(frame.meter)}`, 'L:1/8',
    `Q:${tempoLines.get(0)!}`, ...(chart.swing ? ['R:swing'] : []), `K:${abcKey(key.fifths, key.mode, key.colour)}`,
  ];
  for (const hand of hands) lines.push(`V:${hand} clef=${frame.tracks.get(hand)!.clef}`);
  for (const hand of hands) lines.push(`V:${hand}`, voiceText(frame, hand, written.get(hand)!, chart.keyMap, tempoLines, hand === hands[0] ? frame.roadMap : frame.roadMap.filter((s) => cutAt(frame, s))));
  return { ok: true, abc: `${lines.join('\n')}\n`, hands, warnings, gaps };
}
