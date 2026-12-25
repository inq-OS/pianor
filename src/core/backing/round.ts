/**
 * One round of a backing track as sound (ft_1_81): every note of its parts with its times, to be played over and over with no
 * gap, and where in the form a moment lies. Pure: the player (`game/backing/BackingPlayer.ts`) puts it on the audio clock.
 */
import type { Chart } from '../chart/schema.ts';
import { markedVelocity } from '../chart/articulations.ts';
import { midiToSpelling, pitchClass } from '../chart/pitch.ts';
import { playbackNotes } from '../chart/playback.ts';
import { PPQ, isCompound, msPerBeat, pulseTicks, ticksPerBar } from '../chart/time.ts';
import { chordInKey, type BackingKey, type DegreeChord } from './degree.ts';
import { BASS_TRACK, CHORD_TRACK, backingChart } from './feel.ts';
import { Random } from '../random.ts';
import { FIGURES, STROKES, chordHits, fitsFigure, isFigure, stepsPerBar, tapHits, type TapSound } from './figures.ts';
import type { SongBacking } from './songBacking.ts';
import { strum, type Stroke } from './strum.ts';
import { guitarOf, playedBars, type PlayedBar, type BackingInstrument, type BackingTrack, type Guitar } from './track.ts';

const TUNE_TRACK = 'tune';
export type BackingPart = typeof CHORD_TRACK | typeof BASS_TRACK | typeof TUNE_TRACK;
/** The backing under the student's own playing and the tune over it. `AX-3 provisional:` */
const VELOCITY: Readonly<Record<BackingPart, number>> = { chords: 72, bass: 72, tune: 84 };

/** The pump's stroke up between the beats: felt more than heard. */
const UP_STROKE = 40;
/** The light steps of a waltz under its bass. `AX-3 provisional:` */
const LIGHT_STROKE = 56;

export interface RoundNote {
  readonly part: BackingPart;
  readonly midi: number;
  readonly velocity: number;
  readonly startMs: number;
  readonly endMs: number;
}

/** One beat of hand percussion. */
export interface RoundTap {
  readonly sound: TapSound;
  readonly velocity: number;
  readonly startMs: number;
}

/** How a blown note is played: joined to the note before it or to the next, or begun from under its pitch. */
export interface Blown {
  /** The key it slides out of, when it is joined to the one before. */
  readonly from?: number;
  /** When the note joined to it begins, in ms from the start of the bar as its own times are. */
  readonly intoMs?: number;
  /** Half steps under its pitch it begins. */
  readonly scoop?: number;
}

/** A note of the voice over the band, in ms from the start of the bar it begins in. */
export type LeadNote = Omit<RoundNote, 'part'> & {
  /** Played on the saxophone; else on the one of guitar and piano that does not play the chords. */
  readonly blown?: Blown;
};

/** A voice that plays something new each time round (the game when it trades bars): asked once for every bar, in order. */
export interface Lead {
  /** `bar` counts from the start of the play, `place` is that bar in the round. */
  notesAt(bar: number, place: number, round: Round): readonly LeadNote[];
}

export interface Round {
  /** The track it is a round of. */
  readonly track: BackingTrack;
  readonly notes: readonly RoundNote[];
  /** The hands beside the band, in a style that has them (ft_1_94 rule 8). */
  readonly taps?: readonly RoundTap[];
  /** What plays the chords. */
  readonly sound: BackingInstrument;
  /** The guitar that plays the chords, or leads over a piano that does. */
  readonly guitar: Guitar;
  readonly barMs: number;
  readonly bars: number;
  readonly lead?: Lead;
  /** The saxophone leads: a recording, so the band beside it stays on the computer (ft_1_81 rule 22). */
  readonly blown?: boolean;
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

/** How far a song's tune moves to lie over `track`. */
export const tuneShift = (tune: BackingTune, track: BackingKey): number => shiftTo(tune.key, track);

/** Whether the chords go in the pump's strokes: beats of three have none and take the bass and its chords instead. */
const pumps = (track: BackingTrack): boolean => track.feel === 'pompe' && !isCompound(track.meter);

/** The stroke a style writes at a moment of the track. */
function figureStroke(name: keyof typeof FIGURES, track: BackingTrack, tick: number): Stroke {
  const figure = FIGURES[name];
  const turn = figure.chords.replaceAll('|', '').length;
  const step = Math.round((tick * stepsPerBar(figure)) / ticksPerBar(track.meter, PPQ)) % turn;
  const written = chordHits(figure, turn).find((hit) => hit.step === step);
  // a chord the row has no stroke for is left to ring (`figured` in feel.ts)
  return written ? STROKES[written.sign] : 'ring';
}

/** How the guitar plays a chord: the pump's strokes, else short or left to ring as it is written. */
function strokeOf(track: BackingTrack, note: Chart['notes'][number]): Stroke {
  if (isFigure(track.feel) && fitsFigure(track.feel, track.meter)) return figureStroke(track.feel, track, note.tick);
  if (!note.articulations?.includes('staccato')) return 'ring';
  if (!pumps(track)) return 'short';
  return note.articulations.includes('accent') ? 'back' : 'down';
}

/** Loudness, and how the hands differ from beat to beat: ms late at most, share louder or softer. `AX-3 provisional:` */
const TAP = { hard: 96, soft: 60, late: 7, loud: 0.12 } as const;
/** A hard clap is two people's: the second this many ms after the first, and a little softer. */
const SECOND_CLAP = { afterMs: 11, velocity: 0.8 } as const;

/** What the hands of a track's style beat, in order; nothing in a style without them. */
function tapsOf(track: BackingTrack, bars: number, barMs: number): RoundTap[] {
  if (!isFigure(track.feel) || !fitsFigure(track.feel, track.meter)) return [];
  const figure = FIGURES[track.feel];
  const stepMs = barMs / stepsPerBar(figure);
  return tapHits(figure, bars * stepsPerBar(figure)).flatMap(({ step, sound, hard }, i): RoundTap[] => {
    const random = Random.derive('taps', i);
    const startMs = step * stepMs + random.next() * TAP.late;
    const velocity = Math.round((hard ? TAP.hard : TAP.soft) * (1 + (random.next() - 0.5) * 2 * TAP.loud));
    const one = { sound, velocity, startMs };
    return sound === 'clap' && hard ? [one, { sound, velocity: Math.round(velocity * SECOND_CLAP.velocity), startMs: startMs + SECOND_CLAP.afterMs }] : [one];
  }).sort((a, b) => a.startMs - b.startMs);
}

/** The track's round, with a song's tune over it when one is given, or a voice that goes its own way. */
export function roundOf(track: BackingTrack, tune: BackingTune | null = null, lead?: Lead): Round {
  const backing = backingChart(track);
  const shift = tune ? tuneShift(tune, track) : 0;
  const perBar = ticksPerBar(track.meter, PPQ);
  const chart: Chart = !tune ? backing : {
    ...backing,
    tracks: [...backing.tracks, { id: TUNE_TRACK, role: 'accompaniment', hand: null, clef: 'treble' }],
    notes: [...backing.notes, ...tune.notes.filter((n) => n.tick < backing.bars.length * perBar).map((n) => ({
      tick: n.tick, dur: n.end - n.tick, midi: n.midi + shift, spelling: midiToSpelling(n.midi + shift, track.fifths < 0), track: TUNE_TRACK, voice: 1, bar: Math.floor(n.tick / perBar),
    }))],
  };
  const barMs = (perBar / PPQ) * msPerBeat(track.bpm);
  const lengthMs = backing.bars.length * barMs;
  const strokes = new Map<RoundNote, Stroke>();
  const written = playbackNotes(chart).map((n): RoundNote => {
    const note = chart.notes[n.noteIndexes[0]!]!;
    const part = note.track as BackingPart;
    const stroke = part === 'chords' ? strokeOf(track, note) : null;
    const light = stroke === 'up' || (part === 'chords' && pumps(track) && note.tick % pulseTicks(track.meter) !== 0);
    const played: RoundNote = { part, midi: n.midi, velocity: light ? UP_STROKE : stroke === 'light' ? LIGHT_STROKE : markedVelocity(VELOCITY[part], note.articulations), startMs: n.startMs, endMs: Math.min(n.endMs, lengthMs) };
    if (stroke) strokes.set(played, light ? 'up' : stroke);
    return played;
  });
  const chords = written.filter((n) => n.part === 'chords');
  // a piano's keys go down together; a guitar's strings are crossed
  const hand = track.sound === 'guitar' ? strum(chords, (n) => strokes.get(n)!, lengthMs, 'strum') : chords;
  const notes = [...written.filter((n) => n.part !== 'chords'), ...hand].sort((a, b) => a.startMs - b.startMs);
  const taps = tapsOf(track, backing.bars.length, barMs);
  return { track, notes, ...(taps.length > 0 ? { taps } : {}), sound: track.sound, guitar: guitarOf(track), barMs, bars: backing.bars.length, ...(lead ? { lead } : {}) };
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

/** What the player says sounds now: `waits` for a change that comes at the next bar line, `jump` where it goes to another bar. */
export interface Sounding {
  readonly round: Round;
  readonly ms: number;
  /** The moment in bars from the start of the play, whatever the form and the tempo did since. */
  readonly bar: number;
  readonly begun: boolean;
  readonly waits: 'change' | 'jump' | null;
}

export interface ShownNow {
  /** The bar of the track to show, the chord whose notes fit now, and the place of the one to light in the bar: none in silence. */
  readonly bar: PlayedBar;
  readonly chord: DegreeChord;
  readonly lit: number | null;
}

/**
 * What a screen of `track` with the form's turn `open` open shows while `sounding` is heard: the bar that sounds. A turn just
 * opened stays open until the band is there, and a bar the track no longer has gives way to the open turn's `looked` at, its first where nobody turned over.
 */
export function shownNow(track: BackingTrack, open: number, sounding: Sounding | null, looked = 0): ShownNow {
  const played = playedBars(track);
  const first = played.find((b) => b.turn === open && b.bar === looked) ?? played.find((b) => b.turn === open)!;
  const rest: ShownNow = { bar: first, chord: first.chords[0]!.chord, lit: null };
  if (!sounding?.begun) return rest;
  const at = placeAt(sounding.round, sounding.ms);
  const heard = playedBars(sounding.round.track)[at.bar]!;
  const bar = played.find((b) => b.turn === heard.turn && b.section === heard.section && b.bar === heard.bar);
  if (!bar || (sounding.waits === 'jump' && bar.turn !== open)) return rest;
  return { bar, chord: heard.chords[at.chord]!.chord, lit: bar.chords.length === heard.chords.length ? at.chord : null };
}
