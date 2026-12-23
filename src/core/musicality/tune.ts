/**
 * What each note of the tune does against the harmony (core_25 rule 3): it belongs to the chord, or it is named by how the
 * tune comes to it and leaves it, which is what makes a dissonance sound meant or wrong. Pure.
 */
import type { Harmony } from './harmony.ts';
import { lastBy, pitchClass, type Heard, type Sounding } from './sounding.ts';

/** A step of the tune, in half steps at most. */
export const STEP = 2;

/**
 * `chord`: belongs to it. Outside it: `passing` (step in, step on), `neighbour` (step out and back), `held` (sounded before,
 * steps away), `leapt-to` (leap in, step out), `escape` (step in, leap out), `repeated` (sounds again next), `hanging` (leap or
 * nothing before it, leap or nothing after it).
 */
export type Role = 'chord' | 'passing' | 'neighbour' | 'held' | 'leapt-to' | 'escape' | 'repeated' | 'hanging';

export interface TuneNote {
  readonly note: Heard;
  readonly role: Role;
  /** Half steps from the note before and to the note after; null at the ends and across a rest of a pulse or more. */
  readonly from: number | null;
  readonly to: number | null;
  readonly harmony: Harmony;
}

export function tuneNotes(sounding: Sounding, harmony: readonly Harmony[]): TuneNote[] {
  const { tune } = sounding;
  return tune.map((note, i) => {
    const at = lastBy(harmony, (h) => h.pulse.tick, note.tick);
    const pulse = at.pulse.end - at.pulse.tick;
    const [before, after] = [tune[i - 1], tune[i + 1]];
    const from = before && note.tick - before.end < pulse ? note.midi - before.midi : null;
    const to = after && after.tick - note.end < pulse ? after.midi - note.midi : null;
    const inChord = at.chord === null || at.chord.tones.includes(pitchClass(note.midi));
    return { note, from, to, harmony: at, role: inChord ? 'chord' : outside(from, to) };
  });
}

function outside(from: number | null, to: number | null): Role {
  const steps = (gap: number | null) => gap !== null && gap !== 0 && Math.abs(gap) <= STEP;
  if (to === 0) return 'repeated';
  if (steps(to)) {
    if (from === 0) return 'held';
    if (steps(from)) return Math.sign(from!) === Math.sign(to!) ? 'passing' : 'neighbour';
    return 'leapt-to';
  }
  return steps(from) ? 'escape' : 'hanging';
}
