import { soundingTicks } from './articulations.ts';
import type { Chart } from './schema.ts';

/**
 * A rolled chord (core_09.AC95): the wavy line before a chord, its notes played one after another from the lowest up. Every
 * note of the chord carries `rolled`; a hand's voices at one tick roll together.
 */

/** Computer playback starts each note of a rolled chord this long (ms, whatever the tempo) after the one under it... */
export const ROLL_STEP_MS = 45;
/** ...but the whole roll takes at most this share of its shortest note's length, so a short chord still sounds as one. */
export const ROLL_SHARE = 1 / 3;
/** How far apart (ms) two notes next to each other in a roll may be pressed, with each still on time in Tempo mode. `AX-3 provisional:` a slow hand's roll. */
export const ROLL_ALLOWANCE_MS = 80;

/** A note's place in its roll, 0 the lowest, of `count` notes. */
export interface RollPlace {
  place: number;
  count: number;
  /** How long the shortest note of the roll sounds, in ticks: the roll is over well before it ends. */
  ticks: number;
}

/** The place of each note that is rolled, by chart note. A lone note left of a chord is not rolled. */
export function rollPlaces(chart: Pick<Chart, 'notes'>): Map<number, RollPlace> {
  const chords = new Map<string, number[]>();
  chart.notes.forEach((n, i) => {
    if (n.rolled) chords.set(`${n.track}/${n.tick}`, [...(chords.get(`${n.track}/${n.tick}`) ?? []), i]);
  });
  const places = new Map<number, RollPlace>();
  for (const chord of chords.values()) {
    const keys = [...new Set(chord.map((i) => chart.notes[i]!.midi))].sort((a, b) => a - b);
    const ticks = Math.min(...chord.map((i) => soundingTicks(chart.notes[i]!.dur, chart.notes[i]!.articulations)));
    if (keys.length > 1) for (const i of chord) places.set(i, { place: keys.indexOf(chart.notes[i]!.midi), count: keys.length, ticks });
  }
  return places;
}

/**
 * How far off its time a press `errorMs` from the beat is for a note of a roll: the roll may start on the beat or end on it, as
 * players do both, so a note is on time from as many steps before the beat as notes follow it to as many after as come before it.
 */
export function rollError(errorMs: number, roll: Pick<RollPlace, 'place' | 'count'> | undefined): number {
  if (!roll) return errorMs;
  const late = roll.place * ROLL_ALLOWANCE_MS, early = (roll.count - 1 - roll.place) * ROLL_ALLOWANCE_MS;
  return errorMs > late ? errorMs - late : errorMs < -early ? errorMs + early : 0;
}

/** How much longer (ms) the keys of a step may take and still count as pressed together, when one of its chords is rolled. */
export const rollSlackMs = (rolls: ReadonlyMap<number, RollPlace>, notes: readonly number[]): number =>
  Math.max(0, ...notes.map((i) => ((rolls.get(i)?.count ?? 1) - 1) * ROLL_ALLOWANCE_MS));
