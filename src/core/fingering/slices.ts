/**
 * From the notes of one hand to the slices the search works on (ft_1_30): notes struck at the same tick make one slice,
 * lowest key first, with the keys the hand still holds from before, so no finger is asked for twice. Keeps where each note went, so the found fingers can be written back. Pure.
 */
import { FINGERS, type Finger, type FingerHand } from './costs.ts';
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

/** Whether one hand has a finger for each of `pitches`, lowest first, in the order it lies, the written ones kept. */
function fits(hand: FingerHand, pitches: readonly number[], written: (midi: number) => Finger | undefined): boolean {
  let next = 1;
  for (const midi of hand === 'RH' ? pitches : [...pitches].reverse()) {
    const finger = written(midi) ?? next;
    if (finger < next) return false;
    next = finger + 1;
  }
  return next <= FINGERS.length + 1;
}

/**
 * The keys down when `struck` are struck, lowest first: those, and of the keys still sounding, the nearest first, each that a
 * finger can go on holding beside them. A key too far, or in the way of a written finger, is let go.
 */
function keysDown(hand: FingerHand, struck: readonly number[], sounding: readonly number[], written: (midi: number) => Finger | undefined): number[] {
  let down = [...new Set(struck)].sort((a, b) => a - b);
  const [low, high] = [down[0]!, down.at(-1)!];
  const off = (midi: number) => Math.max(low - midi, midi - high, 0);
  for (const midi of [...new Set(sounding)].filter((m) => !struck.includes(m)).sort((a, b) => off(a) - off(b) || a - b)) {
    const all = [...down, midi].sort((a, b) => a - b);
    if (all.at(-1)! - all[0]! <= HOLDS && fits(hand, all, written)) down = all;
  }
  return down;
}

export function handSlices(hand: FingerHand, notes: readonly HandNote[]): HandSlices {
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
    const at = (midi: number) => list.filter((n) => n.midi === midi);
    const written = (midi: number) => at(midi).find((n) => n.finger !== undefined)?.finger;
    const pitches = keysDown(hand, list.map((n) => n.midi), sounding.map((n) => n.midi), written);
    group.forEach((i) => (places[i] = { slice: s, key: pitches.indexOf(notes[i]!.midi) }));
    slices.push({
      pitches,
      start,
      end: Math.max(...list.map((n) => n.end), ...sounding.filter((n) => pitches.includes(n.midi)).map((n) => n.end)),
      fixed: pitches.map(written),
      preferred: pitches.map((midi) => at(midi).find((n) => n.preferred !== undefined)?.preferred),
      setDown: list.some((n) => n.setDown === true),
      // held on by the same finger: tied into this note, or still down under it
      tied: pitches.map((midi) => prev !== undefined && prev.pitches.includes(midi) && (at(midi).length === 0 || into.some((n) => n.midi === midi))),
      held: pitches.map((midi) => at(midi).length === 0),
    });
    // a key the hand has let go is the pedal's from then on
    sounding = [...sounding.filter((n) => pitches.includes(n.midi)), ...list];
  });
  return { slices, places };
}
