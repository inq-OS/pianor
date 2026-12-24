/**
 * A piano left on Transpose, noticed while it is played (ft_1_89 rule 9): every key then sends the note some steps beside
 * its own, so right playing reads as wrong. Only the first key at each note tells, because a player looking for the note
 * presses others after it. Pure: fed with what the judge said, drawn by the staff.
 */
import { isWhiteKey } from '../chart/pitch';
import type { NoteJudged } from '../judge/types';

/**
 * AX-3 provisional: how many notes in a row must start off by the same step, over how many different written notes, and the
 * farthest step looked for. A whole octave is never one: the 8 beside the key says that already, and a hand laid an octave
 * off looks the same.
 */
export const SHIFT_RULES = { inARow: 5, differentNotes: 3, farthest: 11 };

interface Run {
  tries: number;
  notes: ReadonlySet<number>;
  /**
   * A black key came for a white one, or a white for a black. A hand laid one key off along the white keys also misses by
   * the same step for a while, but never does this.
   */
  colourCrossed: boolean;
}

export class ShiftWatch {
  private runs: ReadonlyMap<number, Run> = new Map();
  private lastStep: string | null = null;
  private shiftNow = 0;

  /** By how many semitones the piano sounds beside its keys; 0: nothing noticed. */
  get shift(): number {
    return this.shiftNow;
  }

  /**
   * One judged key of `run` (each pass has its own name), with the written notes awaited when it came. Returns whether
   * `shift` changed. A note whose first key was right ends it all: the piano is, or is again, as written.
   */
  judged(event: NoteJudged, awaited: readonly number[], run: string): boolean {
    const step = `${run}/${event.stepIndex}`;
    if (step === this.lastStep) return false;
    this.lastStep = step;
    const before = this.shiftNow;
    if (event.verdict === 'correct') {
      this.runs = new Map();
      this.shiftNow = 0;
      return before !== 0;
    }
    const runs = new Map<number, Run>();
    for (const note of awaited) {
      const off = event.midi - note;
      if (Math.abs(off) > SHIFT_RULES.farthest) continue;
      const was = this.runs.get(off);
      runs.set(off, {
        tries: (was?.tries ?? 0) + 1,
        notes: new Set([...(was?.notes ?? []), note]),
        colourCrossed: (was?.colourCrossed ?? false) || isWhiteKey(event.midi) !== isWhiteKey(note),
      });
    }
    this.runs = runs;
    const found = [...runs].find(([, r]) => r.tries >= SHIFT_RULES.inARow && r.notes.size >= SHIFT_RULES.differentNotes && r.colourCrossed);
    // once shown it stays until a right first key: one slip more does not make the piano right
    if (found) this.shiftNow = found[0];
    return before !== this.shiftNow;
  }
}

/** The one watch of the piano attached now: what it noticed holds from one piece to the next. */
export const PIANO_SHIFT = new ShiftWatch();
