/**
 * What each note of the tune does against the harmony (core_25 rule 3): it belongs to the chord, or it is named by how the
 * tune comes to it and leaves it, which is what makes a dissonance sound meant or wrong. Pure.
 */
import type { Harmony } from './harmony.ts';
import { lastBy, pitchClass, together, type Heard, type Sounding } from './sounding.ts';

/** A step of the tune, in half steps at most. */
export const STEP = 2;

/**
 * `chord`: belongs to it. `colour`: a note the style lets stay beside it. Outside it: `passing` (step in, step on), `neighbour` (step out and back), `held` (sounded before,
 * steps away), `leapt-to` (leap in, step out), `escape` (step in, leap out), `repeated` (sounds again next), `hanging` (leap or
 * nothing before it, leap or nothing after it).
 */
export type Role = 'chord' | 'colour' | 'passing' | 'neighbour' | 'held' | 'leapt-to' | 'escape' | 'repeated' | 'hanging';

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
    const at = harmonyUnder(harmony, note);
    const pulse = at.pulse.length;
    const [before, after] = [tune[i - 1], tune[i + 1]];
    const from = before && note.tick - before.end < pulse ? note.midi - before.midi : null;
    const to = after && after.tick - note.end < pulse ? after.midi - note.midi : null;
    const pc = pitchClass(note.midi);
    const role = at.chord === null || at.chord.tones.includes(pc) ? 'chord' : at.chord.colours.includes(pc) ? 'colour' : outside(from, to);
    return { note, from, to, harmony: at, role };
  });
}

/** The chord a note is heard against: the one it starts on; of written chords the one it sounds over longest, for a note may come in ahead of its chord. */
export function harmonyUnder(harmony: readonly Harmony[], note: Pick<Heard, 'tick' | 'end'>): Harmony {
  const start = lastBy(harmony, (h) => h.pulse.tick, note.tick);
  if (!start.given) return start;
  let [best, longest] = [start, 0];
  let [first, sofar] = [start, 0];
  for (const h of harmony) {
    const shared = together(h.pulse, note);
    if (shared === 0) continue;
    if (h.chord?.root !== first.chord?.root || h.chord?.quality !== first.chord?.quality) [first, sofar] = [h, 0];
    sofar += shared;
    if (sofar > longest) [best, longest] = [first, sofar];
  }
  return best;
}

/** Whether a note needs no step to explain it. */
export const atHome = (role: Role): boolean => role === 'chord' || role === 'colour';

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
