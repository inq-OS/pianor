/**
 * The notes of the chords in the bars a player is still to answer in (ft_1_91): each chord as one held chord inside one hand,
 * on the staff the answer is written on, so what fits is read there and played over by what the player plays. Pure.
 */
import { spellingToMidi } from '../chart/pitch.ts';
import { PPQ, pulseTicks, ticksPerBar } from '../chart/time.ts';
import type { TakeKey } from '../editor/recordTake.ts';
import { chordSpellings } from './fittingNotes.ts';
import type { BackingBar, BackingTrack } from './track.ts';

/** The octave they stand in, from middle C up: the keys the right hand lies on. */
const OCTAVE = 4;
/** Root, third and fifth: a seventh would stand a second from the root in one hand, and be hard to read. */
const TONES = 3;

/** The chords from tick `from` of `bars` to their end; one begun before `from` for what is left of it. */
export function chordHints(track: BackingTrack, bars: readonly BackingBar[], from: number): TakeKey[] {
  const full = ticksPerBar(track.meter, PPQ), pulse = pulseTicks(track.meter);
  return bars.flatMap((chords, bar) => {
    let at = bar * full;
    return chords.flatMap(({ chord, beats }) => {
      const down = Math.max(from, at), up = (at += beats * pulse);
      return down >= up ? [] : chordSpellings(track, chord).slice(0, TONES).map((s) => ({ midi: spellingToMidi({ ...s, octave: OCTAVE }), down, up }));
    });
  });
}

/** Where they begin at tick `now` of an answer: at the bar's start while nothing is played in it, else at the next beat nothing is played on. */
export function hintsFrom(track: BackingTrack, keys: readonly TakeKey[], now: number): number {
  const full = ticksPerBar(track.meter, PPQ), pulse = pulseTicks(track.meter);
  const start = Math.floor(now / full) * full, last = Math.max(...keys.map((k) => k.down), -1);
  if (last < start) return start;
  return (Math.floor(Math.max(now, last) / pulse) + 1) * pulse;
}
