/**
 * One round of a backing track as sound (ft_1_81): every note of its parts with its times, to be played over and over with no
 * gap, and where in the form a moment lies. Pure: the player (`game/backing/BackingPlayer.ts`) puts it on the audio clock.
 */
import type { Chart } from '../chart/schema.ts';
import { markedVelocity } from '../chart/articulations.ts';
import { midiToSpelling, pitchClass } from '../chart/pitch.ts';
import { playbackNotes } from '../chart/playback.ts';
import { PPQ, msPerBeat, pulseTicks, ticksPerBar } from '../chart/time.ts';
import { chordInKey, type BackingKey } from './degree.ts';
import { BASS_TRACK, CHORD_TRACK, backingChart } from './feel.ts';
import type { SongBacking } from './songBacking.ts';
import { playedBars, type BackingInstrument, type BackingTrack } from './track.ts';

const TUNE_TRACK = 'tune';
export type BackingPart = typeof CHORD_TRACK | typeof BASS_TRACK | typeof TUNE_TRACK;
/** The backing under the student's own playing and the tune over it. `AX-3 provisional:` */
const VELOCITY: Readonly<Record<BackingPart, number>> = { chords: 72, bass: 72, tune: 84 };

/** The pump's stroke up between the beats: felt more than heard. */
const UP_STROKE = 40;

export interface RoundNote {
  readonly part: BackingPart;
  readonly midi: number;
  readonly velocity: number;
  readonly startMs: number;
  readonly endMs: number;
}

export interface Round {
  /** The track it is a round of. */
  readonly track: BackingTrack;
  readonly notes: readonly RoundNote[];
  /** What plays the chords. */
  readonly sound: BackingInstrument;
  readonly barMs: number;
  readonly bars: number;
}

/** A song's tune and the key it is written in. */
export interface BackingTune {
  readonly key: BackingKey;
  readonly notes: SongBacking['tune'];
}

const homeOf = (key: BackingKey) => chordInKey(key, { degree: 1, alter: 0, suffix: '' }).tones[0]!;

/** How far a tune moves to a track's key: the nearer way round, at most half an octave. */
function shiftTo(from: BackingKey, to: BackingKey): number {
  const up = pitchClass(homeOf(to) - homeOf(from));
  return up > 6 ? up - 12 : up;
}

/** The track's round, with a song's tune over it when one is given. */
export function roundOf(track: BackingTrack, tune: BackingTune | null = null): Round {
  const backing = backingChart(track);
  const shift = tune ? shiftTo(tune.key, track) : 0;
  const perBar = ticksPerBar(track.meter, PPQ);
  const chart: Chart = !tune ? backing : {
    ...backing,
    tracks: [...backing.tracks, { id: TUNE_TRACK, role: 'accompaniment', hand: null, clef: 'treble' }],
    notes: [...backing.notes, ...tune.notes.filter((n) => n.tick < backing.bars.length * perBar).map((n) => ({
      tick: n.tick, dur: n.end - n.tick, midi: n.midi + shift, spelling: midiToSpelling(n.midi + shift, track.fifths < 0), track: TUNE_TRACK, voice: 1, bar: Math.floor(n.tick / perBar),
    }))],
  };
  const barMs = (perBar / PPQ) * msPerBeat(track.bpm);
  const notes = playbackNotes(chart).map((n): RoundNote => {
    const written = chart.notes[n.noteIndexes[0]!]!;
    const part = written.track as BackingPart;
    const light = part === 'chords' && track.feel === 'pompe' && written.tick % pulseTicks(track.meter) !== 0;
    return { part, midi: n.midi, velocity: light ? UP_STROKE : markedVelocity(VELOCITY[part], written.articulations), startMs: n.startMs, endMs: Math.min(n.endMs, backing.bars.length * barMs) };
  });
  return { track, notes, sound: track.sound, barMs, bars: backing.bars.length };
}

/** Where in the form a time into the round lies: the bar, counted over the whole round, and the place of its chord in it. */
export function placeAt(round: Round, ms: number): { bar: number; chord: number } {
  const length = round.bars * round.barMs;
  const into = ((ms % length) + length) % length;
  const bar = Math.min(round.bars - 1, Math.floor(into / round.barMs));
  const chords = playedBars(round.track)[bar]!.chords;
  const total = chords.reduce((sum, c) => sum + c.beats, 0);
  let beat = ((into - bar * round.barMs) / round.barMs) * total;
  const chord = chords.findIndex((c) => (beat -= c.beats) < 0);
  return { bar, chord: chord < 0 ? chords.length - 1 : chord };
}
