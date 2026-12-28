/**
 * Quiet music (ft_1_41): slow piano tunes over a humming bass, six for each time of day, played live by the game's piano.
 * The tunes are data (`content/music/tunes.json`); here are their schema, which one plays next, when each note falls, and
 * how loud. Pure: no Web Audio, so a test can count what plays.
 */
import { z } from 'zod';
import { SKY_PHASES, type SkyPhase } from '../sky/skyPhase';
import { NOTE_HUSH_MS, type AmbienceVolume } from './ambience';

/** A random source giving numbers in [0, 1). */
export type Rng = () => number;

const midi = z.int().min(21).max(108);

/** The lowest note a tune may play, its octave below included: the player fetches no piano sample under it. */
export const LOWEST_NOTE = 40;

export const tuneSchema = z.object({
  /** A short name, unique in the file. */
  id: z.string().min(1),
  /** The time of day it is played at. */
  phase: z.enum(SKY_PHASES as [SkyPhase, ...SkyPhase[]]),
  /** The harmony, one chord after another and round again, a first part and one that leaves it and leads back: the bass hums `bass`, the piano picks from `notes`. */
  chords: z.array(z.object({ bass: midi, notes: z.array(midi).min(2) })).min(2),
  /** Seconds each chord lasts. */
  chordSeconds: z.number().min(4).max(60),
  /** Seconds between two notes at least, and the most added to it at random. */
  gap: z.number().min(0.2),
  gapRange: z.number().min(0),
  /** How hard the piano plays, 0 to 1. */
  velocity: z.number().min(0).max(1),
  /** The chance a note gets a second one an octave down, and that a little figure of two or three notes follows it. */
  pair: z.number().min(0).max(1),
  figure: z.number().min(0).max(1),
  /** Seconds between the notes of a figure. */
  figureGap: z.number().min(0.1),
  /** The piano's top softened above this (Hz): a darker tune at night. */
  toneHz: z.number().min(200).max(20000),
  /** How much of the piano is heard through the hall, 0 to 1, and how long the hall rings (s). */
  wet: z.number().min(0).max(1),
  decay: z.number().min(0.2).max(8),
  /** How loud the bass hums, about 1. */
  hum: z.number().min(0).max(2),
});
export type Tune = z.infer<typeof tuneSchema>;

export const tunesFileSchema = z.object({
  schemaVersion: z.literal(1),
  source: z.string().min(1),
  license: z.string().min(1),
  tunes: z.array(tuneSchema).min(1),
}).refine((file) => new Set(file.tunes.map((t) => t.id)).size === file.tunes.length, { message: 'tune ids must be unique' });

/** Seconds of quiet between two tunes, at least and at most: the place's own sounds have the room to themselves a while. AX-3 provisional, like every length here. */
export const REST_S = { least: 20, most: 60 } as const;

/** A tune is made of parts of so many chords, and ends with one of them. */
export const PART_CHORDS = 4;

/** How long tune `tune` plays, in seconds: once through its chords, about two minutes. */
export function tuneSeconds(tune: Tune): number {
  return tune.chords.length * tune.chordSeconds;
}

/**
 * The next tune for `phase`: the tunes of that time of day shuffled, none played twice before all have been (`heard`, the
 * ids played already, oldest first), and never the one just played again; null when no tune is for that phase.
 */
export function nextTune(tunes: readonly Tune[], phase: SkyPhase, heard: readonly string[], rng: Rng): Tune | null {
  const own = tunes.filter((t) => t.phase === phase);
  if (own.length === 0) return null;
  const last = heard.at(-1);
  // the round so far: the ids heard since the last time every tune of the phase had been played
  const round = new Set<string>();
  for (const id of heard) {
    if (!own.some((t) => t.id === id)) continue;
    round.add(id);
    if (round.size === own.length) round.clear();
  }
  let left = own.filter((t) => !round.has(t.id));
  if (left.length > 1) left = left.filter((t) => t.id !== last);
  return left[Math.floor(rng() * left.length)] ?? own[0]!;
}

export type MusicEvent =
  /** The piano plays `midi` at `at` (s), this hard (0 to 1). */
  | { kind: 'note'; at: number; midi: number; velocity: number }
  /** The bass hums `midi` from `at` for `length` seconds, swelling in and out. */
  | { kind: 'hum'; at: number; midi: number; length: number };

/** Where a tune has got to: the start of its next chord, how many chords it has played, and when it began. */
export interface TuneState {
  chord: number;
  played: number;
  started: number;
}

export function startTune(at: number): TuneState {
  return { chord: at, played: 0, started: at };
}

/** True once the tune has had its time and a part of it is at its end. */
export function tuneDone(tune: Tune, state: TuneState): boolean {
  // half a second of play, for sums of fractions of a second
  return state.played > 0 && state.played % PART_CHORDS === 0 && state.chord - state.started > tuneSeconds(tune) - 0.5;
}

/**
 * The events of tune `tune` whose chords start before `until` (s), chord by chord; `state` moves on, so the next call
 * carries on. A few notes of each chord, far apart, now and then one with its octave below, now and then a little figure.
 * `begins` is told each chord's number and start, and answers how long it lasts: as long as is played over it.
 */
export function planTune(tune: Tune, state: TuneState, until: number, rng: Rng, begins: (played: number, at: number) => number = () => tune.chordSeconds): MusicEvent[] {
  const events: MusicEvent[] = [];
  const pick = (notes: readonly number[]) => notes[Math.floor(rng() * notes.length)]!;
  while (state.chord < until && !tuneDone(tune, state)) {
    const { bass, notes } = tune.chords[state.played % tune.chords.length]!;
    const start = state.chord;
    const seconds = begins(state.played, start);
    const end = start + seconds;
    events.push({ kind: 'hum', at: start, midi: bass, length: seconds });
    let t = start + 0.5 + rng() * 1.5;
    while (t < end - 1) {
      events.push({ kind: 'note', at: t, midi: pick(notes), velocity: tune.velocity * (0.8 + rng() * 0.4) });
      if (rng() < tune.pair) events.push({ kind: 'note', at: t + 0.02, midi: pick(notes) - 12, velocity: tune.velocity * 0.6 });
      if (rng() < tune.figure) {
        const count = 1 + Math.floor(rng() * 2);
        for (let j = 1; j <= count; j++) events.push({ kind: 'note', at: t + j * tune.figureGap, midi: pick(notes), velocity: tune.velocity * 0.8 });
        t += count * tune.figureGap;
      }
      t += tune.gap + rng() * tune.gapRange;
    }
    state.chord = end;
    state.played++;
  }
  return events.sort((a, b) => a.at - b.at);
}

/** The player's choice of how loud the music is: 0 off, then three steps, as the place sounds (ft_1_40). */
export type MusicVolume = AmbienceVolume;
/** AX-3 provisional: the middle step, as the place sounds: on the quiet one the music measured no louder than the wind and was missed. */
export const DEFAULT_MUSIC_VOLUME: MusicVolume = 2;
const VOLUME_GAIN: readonly number[] = [0, 0.4, 0.7, 1];

export interface MusicMoment {
  volume: MusicVolume;
  /** True while something is played over the place (an exchange, a teaching). */
  playing: boolean;
  /** Ms since the last note on the piano, or null if none was played on this screen. */
  sinceNoteMs: number | null;
}

/**
 * How loud the music is now, 0 to 1: the player's step, and silent while the student plays or an exchange or a teaching is on,
 * since a tune on the same piano would blur the notes the student hears (AX-0). It comes back once the playing stops.
 */
export function musicGain(moment: MusicMoment): number {
  if (moment.playing) return 0;
  if (moment.sinceNoteMs !== null && moment.sinceNoteMs < NOTE_HUSH_MS) return 0;
  return VOLUME_GAIN[moment.volume]!;
}
