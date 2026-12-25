/**
 * From the notes of one hand to the slices the search works on (ft_1_30): notes struck at the same tick make one slice,
 * lowest key first, with the keys the hand still holds from before, so no finger is asked for twice. Keeps where each note went, so the found fingers can be written back. Pure.
 */
import type { Finger } from './costs.ts';
import type { FingerSlice } from './search.ts';

/** A note of one hand, in absolute ticks. */
export interface HandNote {
  midi: number;
  start: number;
  end: number;
  finger?: Finger | undefined;
  /** Held into the next note of the same key (not struck again). */
  tieNext?: boolean | undefined;
  /** The finger the level's hand position names for this note, if any. */
  preferred?: Finger | undefined;
  /** The hand is lifted and set down anew here (`FingerSlice.setDown`). */
  setDown?: boolean | undefined;
}

export interface HandSlices {
  slices: FingerSlice[];
  /**
   * For each note given, in the given order: its slice and its place among that slice's keys. Two notes on one key at one
   * moment (two voices) share a place; a key only held on from an earlier slice is no note's place.
   */
  places: { slice: number; key: number }[];
}

/** The farthest two keys a hand holds down at once, in semitones: over an octave the pedal holds the note, not the finger. */
const HOLDS = 12;
const MOST_KEYS = 5;

/** The keys down when `struck` are struck, lowest first: those and the ones a finger still holds, if one hand can. */
function keysDown(struck: readonly number[], held: readonly number[]): number[] {
  const own = [...new Set(struck)];
  const all = [...new Set([...struck, ...held])].sort((a, b) => a - b);
  return all.length <= MOST_KEYS && all.at(-1)! - all[0]! <= HOLDS ? all : own.sort((a, b) => a - b);
}

export function handSlices(notes: readonly HandNote[]): HandSlices {
  const order = notes.map((_, i) => i).sort((a, b) => notes[a]!.start - notes[b]!.start || notes[a]!.midi - notes[b]!.midi);
  const slices: FingerSlice[] = [];
  const members: number[][] = [];
  for (const i of order) {
    const n = notes[i]!;
    const last = members.at(-1);
    if (last && notes[last[0]!]!.start === n.start) last.push(i);
    else members.push([i]);
  }
  const places = new Array<{ slice: number; key: number }>(notes.length);
  let sounding: HandNote[] = [];
  members.forEach((group, s) => {
    const prev = slices[s - 1];
    const list = group.map((i) => notes[i]!);
    const { start } = list[0]!;
    const into = sounding.filter((n) => n.tieNext === true && n.end === start);
    sounding = sounding.filter((n) => n.end > start);
    const pitches = keysDown(list.map((n) => n.midi), sounding.map((n) => n.midi));
    const at = (midi: number) => list.filter((n) => n.midi === midi);
    group.forEach((i) => (places[i] = { slice: s, key: pitches.indexOf(notes[i]!.midi) }));
    slices.push({
      pitches,
      start,
      end: Math.max(...list.map((n) => n.end), ...sounding.filter((n) => pitches.includes(n.midi)).map((n) => n.end)),
      fixed: pitches.map((midi) => at(midi).find((n) => n.finger !== undefined)?.finger),
      preferred: pitches.map((midi) => at(midi).find((n) => n.preferred !== undefined)?.preferred),
      setDown: list.some((n) => n.setDown === true),
      // held on by the same finger: tied into this note, or still down under it
      tied: pitches.map((midi) => prev !== undefined && prev.pitches.includes(midi) && (at(midi).length === 0 || into.some((n) => n.midi === midi))),
      held: pitches.map((midi) => at(midi).length === 0),
    });
    sounding = [...sounding, ...list];
  });
  return { slices, places };
}
