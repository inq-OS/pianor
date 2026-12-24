/**
 * How a musician of the student's band plays its part of a tune (ft_1_83, slice 1b): the notes of the chart as a player would
 * blow or pluck them in time, on the octave its instrument has. The beat is never moved: what is human here is only how loud a
 * note is, what is joined to what and where a breath is taken, so that the student can play to it. Pure.
 */
import { playbackNotes, MS_PER_SECOND, type Chart } from '../chart';
import { VOICE_SAMPLES, type VoiceInstrument, type VoiceNote } from '../sound/sceneVoices';

/** `AX-3 provisional:` how far from its recorded notes an instrument is still itself, in half steps. */
const REACH = 5;
/** How loud: the first beat of a bar, another beat, between beats. `AX-3 provisional:` */
const LEVEL = { bar: 0.74, beat: 0.62, between: 0.5 } as const;
/** Two notes this close (half steps) in one beat are joined without a new breath. */
const JOINED = 2;
/** Seconds of breath at the end of a phrase, and the bars of one. */
const BREATH_S = 0.16;
const PHRASE_BARS = 2;
/** A short last note keeps this share of itself beside the breath. */
const SHORTEST = 0.6;
/** The share of its written length a note not joined to the next is held. */
const HELD = 0.92;

/** By how many half steps, whole octaves, `midis` move to lie where `instrument` sounds like itself; the nearest move that leaves the fewest outside. */
export function octaveFor(instrument: VoiceInstrument, midis: readonly number[]): number {
  const own = VOICE_SAMPLES[instrument], low = Math.min(...own) - REACH, high = Math.max(...own) + REACH;
  const outside = (move: number) => midis.filter((m) => m + move < low || m + move > high).length;
  return [0, 12, -12, 24, -24].reduce((best, move) => (outside(move) < outside(best) ? move : best), 0);
}

/** By how many half steps `instrument` moves a part: asked of the whole part, so a few bars of it sound where they do in the whole. */
export const moveOf = (whole: Chart, instrument: VoiceInstrument): number => octaveFor(instrument, whole.notes.map((n) => n.midi));

/** The part as `instrument` plays it at `percent` of the tune's tempo: times in seconds from the first beat. `move` is the whole part's when `chart` is only some bars of it. */
export function playedPart(chart: Chart, instrument: VoiceInstrument, percent: number, move = moveOf(chart, instrument)): VoiceNote[] {
  const notes = playbackNotes(chart, { tempoScale: percent / 100 }).filter((note) => note.noteIndexes.length > 0);
  const written = notes.map((note) => chart.notes[note.noteIndexes[0]!]!);
  const phraseEnds = new Set(chart.bars.filter((_, i) => (i + 1) % PHRASE_BARS === 0 || i === chart.bars.length - 1).map((b) => b.endTick));
  // in a chord no note is joined to another: they sound together
  const alone = written.map((note, i) => written[i - 1]?.tick !== note.tick && written[i + 1]?.tick !== note.tick);
  const slurs = written.map((note, i) => {
    const before = written[i - 1];
    return before !== undefined && alone[i] === true && alone[i - 1] === true && note.tick % chart.ppq !== 0 && note.midi !== before.midi && Math.abs(note.midi - before.midi) <= JOINED;
  });
  return notes.map((note, i) => {
    const { tick, bar } = written[i]!, last = chart.notes[note.noteIndexes.at(-1)!]!, at = note.startMs / MS_PER_SECOND, whole = (note.endMs - note.startMs) / MS_PER_SECOND;
    const level = tick === chart.bars[bar]!.startTick ? LEVEL.bar : tick % chart.ppq === 0 ? LEVEL.beat : LEVEL.between;
    const length = slurs[i + 1] ? whole : phraseEnds.has(last.tick + last.dur) ? Math.max(whole * SHORTEST, whole - BREATH_S) : whole * HELD;
    return { at, length, midi: note.midi + move, level, slur: slurs[i]!, slide: 0 };
  });
}

/** Notes of a part blown in one breath, one joined to the next: what a musician is handed at once, for the joining is in how they are played. */
export interface Breath {
  readonly instrument: VoiceInstrument;
  /** Where it begins and ends on the part, in ticks. */
  readonly tick: number;
  readonly end: number;
  /** Their times in seconds from the breath's own beginning. */
  readonly notes: readonly VoiceNote[];
}

/** The part of `playedPart` breath by breath, for a play that may begin anywhere, go round or be left. */
export function breathsOf(chart: Chart, instrument: VoiceInstrument, percent: number, move = moveOf(chart, instrument)): Breath[] {
  const written = playbackNotes(chart).filter((note) => note.noteIndexes.length > 0).map((n) => ({ first: chart.notes[n.noteIndexes[0]!]!, last: chart.notes[n.noteIndexes.at(-1)!]! }));
  const breaths: { instrument: VoiceInstrument; tick: number; end: number; notes: VoiceNote[] }[] = [];
  playedPart(chart, instrument, percent, move).forEach((note, i) => {
    const { first, last } = written[i]!, end = last.tick + last.dur, open = breaths.at(-1);
    if (note.slur && open) {
      open.notes.push(note);
      open.end = end;
    } else breaths.push({ instrument, tick: first.tick, end, notes: [note] });
  });
  return breaths.map((breath) => ({ ...breath, notes: breath.notes.map((n) => ({ ...n, at: n.at - breath.notes[0]!.at })) }));
}
