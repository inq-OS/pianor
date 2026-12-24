/**
 * A piano left on Transpose, noticed while it is played (ft_1_89 rule 9): every key then sends the note some steps beside
 * its own, so right playing reads as wrong. Only the first key at each note tells, because a player looking for the note
 * presses others after it. Pure: fed with what the judge said, drawn by the staff.
 */
import { isWhiteKey } from '../chart/pitch';
import type { NoteJudged } from '../judge/types';

/**
 * AX-3 provisional: how many notes in a row must start off by the same step, over how many different written notes, and the
 * farthest step looked for; and after how many right first keys in a row the sign goes, whatever notes they were. A whole
 * octave is never a shift: the 8 beside the key says that already, and a hand laid an octave off looks the same.
 */
export const SHIFT_RULES = { inARow: 5, differentNotes: 3, farthest: 11, rightAgain: 3 };

export class ShiftWatch {
  /** The step every first key was off by lately, over how many notes; null after a right one. */
  private row: { off: number; tries: number; blackForWhite: boolean } | null = null;
  /** The written notes missed in this row: a player finds each by hunting, and presses the found key first next time. */
  private readonly missed = new Set<number>();
  private rightInARow = 0;
  private lastStep: string | null = null;
  private shiftNow = 0;

  /** By how many semitones the piano sounds beside its keys; 0: nothing noticed. */
  get shift(): number {
    return this.shiftNow;
  }

  /** Another piano, or none: what was noticed was the last one's. */
  reset(): void {
    this.forget();
    this.lastStep = null;
  }

  /**
   * One judged key at the step whose only written note is `note`; null for a chord, where the key meant cannot be told and
   * nothing is learned. `run` names the pass; `key` is the key that plays the note on a short piano (rule 7). Returns whether
   * `shift` changed.
   */
  judged(event: NoteJudged, note: number | null, run: string, key: number | null = note): boolean {
    const step = `${run}/${event.stepIndex}`;
    if (step === this.lastStep) return false;
    this.lastStep = step;
    if (note === null || key === null) return false;
    const before = this.shiftNow;
    if (event.verdict === 'correct') this.right(note);
    else this.wrong(event.midi - key, note, isWhiteKey(note) && !isWhiteKey(event.midi));
    return before !== this.shiftNow;
  }

  /** A learning run stops at a wrong key and starts again before it, so notes found by hunting come right in between. */
  private right(note: number): void {
    this.rightInARow++;
    if (!this.missed.has(note) || (this.shiftNow !== 0 && this.rightInARow >= SHIFT_RULES.rightAgain)) this.forget();
  }

  private wrong(off: number, note: number, blackForWhite: boolean): void {
    this.rightInARow = 0;
    // once shown it stays over a slip: one key more beside the row does not make the piano right
    if (this.shiftNow !== 0) { this.missed.add(note); return; }
    if (this.row?.off !== off) {
      this.missed.clear();
      this.row = null;
      if (off === 0 || Math.abs(off) > SHIFT_RULES.farthest) return;
    }
    this.missed.add(note);
    // a hand laid beside its place on the white keys misses by one step for a while too, and plays white for a written black;
    // a black key for a written white one it does not play
    this.row = { off, tries: (this.row?.tries ?? 0) + 1, blackForWhite: (this.row?.blackForWhite ?? false) || blackForWhite };
    if (this.row.tries >= SHIFT_RULES.inARow && this.missed.size >= SHIFT_RULES.differentNotes && this.row.blackForWhite) this.shiftNow = off;
  }

  private forget(): void {
    this.row = null;
    this.missed.clear();
    this.rightInARow = 0;
    this.shiftNow = 0;
  }
}

/** The one watch of the piano attached now: what it noticed holds from one piece to the next. */
export const PIANO_SHIFT = new ShiftWatch();
