/**
 * How a musician of the student's band plays its part of a tune (ft_1_83, slice 1b): the notes of the chart as a player would
 * blow or pluck them in time, on the octave its instrument has. The beat is never moved: what is human here is only how loud a
 * note is, what is joined to what and where a breath is taken, so that the student can play to it; each musician does that by
 * its nature (ft_1_82 rule 11). Pure.
 */
import { meterAt, pickupTicks, playbackNotes, pulseTicks, MS_PER_SECOND, type Chart } from '../chart';
import { swingMaps } from '../chart/swing.ts';
import type { Dials } from '../character/nature';
import { VOICE_SAMPLES, type VoiceInstrument, type VoiceNote } from '../sound/sceneVoices';
import type { Job } from './tune.ts';

/** `AX-3 provisional:` how far from its recorded notes an instrument is still itself, in half steps. */
const REACH = 5;
/** How loud: the first beat of a bar, another beat, between beats. `AX-3 provisional:` */
const LEVEL = { bar: 0.74, beat: 0.62, between: 0.5 } as const;
/** `AX-3 provisional:` how a musician's nature plays a part. A pair is a dial's two ends, the middle one of no nature. */
const TOUCH = {
  /** By `firm`: how loud beside `LEVEL`, how far its three lie apart, and how much a phrase swells to its middle: the soft ones shape, the firm ones march. */
  loud: [0.72, 1.28],
  apart: [0.4, 1.6],
  swell: [0.12, 0],
  /** By `pace`: two notes this close (half steps) in one beat are joined without a new breath. */
  joined: [4, 0],
  /** By `pace`: the share of its written length a note not joined to the next is held, and the seconds of breath at the end of a phrase. */
  held: [0.98, 0.86],
  breath: [0.22, 0.1],
} as const;
/** `AX-3 provisional:` how loud each job is beside the tune, which is heard over all of them. */
const JOB_LEVEL: Record<Job, number> = { tune: 1, second: 0.6, chords: 0.65, bass: 0.74 };
/** The bars of a phrase. */
const PHRASE_BARS = 2;
/** A short last note keeps this share of itself beside the breath. */
const SHORTEST = 0.6;

/** What of a character's nature is heard in a part whose beat and notes are not its own. */
export type Touch = Pick<Dials, 'pace' | 'firm'>;
const NO_NATURE: Touch = { pace: 0.5, firm: 0.5 };
const between = ([from, to]: readonly [number, number], dial: number): number => from + (to - from) * dial;

/** How many of `midis` lie too far from the recorded notes of `instrument` once moved by `move`. */
export function outOfReach(instrument: VoiceInstrument, midis: readonly number[], move: number): number {
  const own = VOICE_SAMPLES[instrument], low = Math.min(...own) - REACH, high = Math.max(...own) + REACH;
  return midis.filter((m) => m + move < low || m + move > high).length;
}

/** The whole octaves a part may be moved by, the nearest first. */
export const OCTAVE_MOVES = [0, 12, -12, 24, -24] as const;

/** By how many half steps, whole octaves, `midis` move to lie where `instrument` sounds like itself; the nearest move that leaves the fewest outside. */
export function octaveFor(instrument: VoiceInstrument, midis: readonly number[]): number {
  const outside = (move: number) => outOfReach(instrument, midis, move);
  return OCTAVE_MOVES.reduce<number>((best, move) => (outside(move) < outside(best) ? move : best), 0);
}

/** By how many half steps `instrument` moves a part: asked of the whole part, so a few bars of it sound where they do in the whole. */
export const moveOf = (whole: Chart, instrument: VoiceInstrument): number => octaveFor(instrument, whole.notes.map((n) => n.midi));

/**
 * Where the phrases of a tune end, in ticks: every `PHRASE_BARS` counted from the first whole bar, and its end. A tune with a
 * pick-up has one before each of its phrases, so there they end that much earlier.
 */
export function phraseEndsOf(chart: Chart): number[] {
  const pickup = pickupTicks(chart.bars, chart.meterMap, chart.ppq);
  // no phrase ends within the last bar, which may be shorter by the pick-up
  return [...(pickup > 0 ? chart.bars.slice(1) : chart.bars).slice(0, -1).filter((_, i) => (i + 1) % PHRASE_BARS === 0).map((b) => b.endTick - pickup), chart.bars.at(-1)!.endTick];
}

/** The same for the bars `first` to `last` of `chart` by themselves, in their own ticks, and their end. */
export function phraseEndsIn(ends: readonly number[], chart: Chart, { first, last }: { readonly first: number; readonly last: number }): number[] {
  const from = chart.bars[first]!.startTick, to = chart.bars[last]!.endTick;
  return [...ends.filter((tick) => tick > from && tick < to), to].map((tick) => tick - from);
}

/** The part as `instrument` plays it at `percent` of the tune's tempo: times in seconds from the first beat. `move` is the whole part's when `chart` is only some bars of it, `touch` the nature of who plays, `job` what the part is in the band, `phraseEnds` the whole part's as `move` is. The notes of a chord share the loudness of one. */
export function playedPart(chart: Chart, instrument: VoiceInstrument, percent: number, move = moveOf(chart, instrument), { pace, firm }: Touch = NO_NATURE, job: Job = 'tune', phraseEnds: readonly number[] = phraseEndsOf(chart)): VoiceNote[] {
  const joined = Math.round(between(TOUCH.joined, pace)), share = between(TOUCH.held, pace), breath = between(TOUCH.breath, pace);
  // under the tune a firm one holds back, or it would cover a soft one's tune
  const loud = Math.min(job === 'tune' ? Infinity : 1, between(TOUCH.loud, firm)), apart = between(TOUCH.apart, firm), swell = between(TOUCH.swell, firm);
  const notes = playbackNotes(chart, { tempoScale: percent / 100 }).filter((note) => note.noteIndexes.length > 0);
  const written = notes.map((note) => chart.notes[note.noteIndexes[0]!]!);
  const pickup = pickupTicks(chart.bars, chart.meterMap, chart.ppq);
  // in a chord no note is joined to another: they sound together
  const alone = written.map((note, i) => written[i - 1]?.tick !== note.tick && written[i + 1]?.tick !== note.tick);
  /** Beats are the meter's, counted from the bar line; a pick-up's from the one after it. */
  const onBeat = ({ tick, bar }: { tick: number; bar: number }) => (tick - (bar === 0 ? chart.bars[0]!.endTick : chart.bars[bar]!.startTick)) % pulseTicks(meterAt(chart.meterMap, tick)) === 0;
  const together = new Map<number, number>();
  for (const { tick } of written) together.set(tick, (together.get(tick) ?? 0) + 1);
  const slurs = written.map((note, i) => {
    const before = written[i - 1];
    return before !== undefined && alone[i] === true && alone[i - 1] === true && !onBeat(note) && !phraseEnds.includes(note.tick) && note.midi !== before.midi && Math.abs(note.midi - before.midi) <= joined;
  });
  return notes.map((note, i) => {
    const { tick, bar } = written[i]!, last = chart.notes[note.noteIndexes.at(-1)!]!, at = note.startMs / MS_PER_SECOND, held = (note.endMs - note.startMs) / MS_PER_SECOND;
    const own = tick >= pickup && tick === chart.bars[bar]!.startTick ? LEVEL.bar : onBeat(written[i]!) ? LEVEL.beat : LEVEL.between;
    const phrase = phraseEnds.findIndex((to) => tick < to), begun = phraseEnds[phrase - 1] ?? 0;
    const through = (tick - begun) / (phraseEnds[phrase]! - begun);
    const level = Math.min(1, loud * (LEVEL.beat + apart * (own - LEVEL.beat)) + swell * (0.5 - (2 * through - 1) ** 2));
    const length = slurs[i + 1] ? held : phraseEnds.includes(last.tick + last.dur) ? Math.max(held * SHORTEST, held - breath) : held * share;
    return { at, length, midi: note.midi + move, level: (level * JOB_LEVEL[job]) / Math.sqrt(together.get(tick)!), slur: slurs[i]!, slide: 0 };
  });
}

/** Notes of a part blown in one breath, one joined to the next: what a musician is handed at once, for the joining is in how they are played. */
export interface Breath {
  readonly instrument: VoiceInstrument;
  /** Where it is heard to begin and end on the part, in ticks: a swung eighth later than it is written. */
  readonly tick: number;
  readonly end: number;
  /** Their times in seconds from the breath's own beginning. */
  readonly notes: readonly VoiceNote[];
}

/** The part of `playedPart` breath by breath, for a play that may begin anywhere, go round or be left. No breath goes on over one of the ticks of `anew`, where a student who gives the beat plays a note it has to wait for. */
export function breathsOf(chart: Chart, instrument: VoiceInstrument, percent: number, move = moveOf(chart, instrument), touch: Touch = NO_NATURE, job: Job = 'tune', anew?: readonly number[], phraseEnds?: readonly number[]): Breath[] {
  const written = playbackNotes(chart).filter((note) => note.noteIndexes.length > 0).map((n) => ({ first: chart.notes[n.noteIndexes[0]!]!, last: chart.notes[n.noteIndexes.at(-1)!]! }));
  const heard = swingMaps(chart)?.heard ?? ((tick: number) => tick);
  const breaths: { instrument: VoiceInstrument; tick: number; end: number; notes: VoiceNote[] }[] = [];
  /** Whether one of `anew` falls after the note before `i` has begun, up to where `i` begins. */
  const parted = (i: number) => anew?.some((tick) => tick > written[i - 1]!.first.tick && tick <= written[i]!.first.tick) ?? false;
  playedPart(chart, instrument, percent, move, touch, job, phraseEnds).forEach((note, i) => {
    const { first, last } = written[i]!, end = heard(last.tick + last.dur), open = breaths.at(-1);
    if (note.slur && open && !parted(i)) {
      open.notes.push(note);
      open.end = end;
    } else breaths.push({ instrument, tick: heard(first.tick), end, notes: [note.slur ? { ...note, slur: false } : note] });
  });
  return breaths.map((breath) => ({ ...breath, notes: breath.notes.map((n) => ({ ...n, at: n.at - breath.notes[0]!.at })) }));
}
