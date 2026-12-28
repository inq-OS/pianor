/**
 * A piano left on Transpose, noticed while it is played (ft_1_89 rule 9): every key then sends the note some steps beside
 * its own, so right playing reads as wrong. Only the first key at each note tells, because a player looking for the note
 * presses others after it. Pure: fed with what the judge said, drawn by the staff.
 */
import { isWhiteKey } from '../chart/pitch';
import type { NoteJudged } from '../judge/types';

/**
 * AX-3 provisional: how many notes in a row must start off by the same step, over how many different written notes, and the
 * farthest step looked for; and how many first keys in a row that it does not explain, right or wrong, end a shift noticed. A whole
 * octave is never a shift: the 8 beside the key says that already, and a hand laid an octave off looks the same.
 */
export const SHIFT_RULES = { inARow: 5, differentNotes: 3, farthest: 11, againstInARow: 3 };

export class ShiftWatch {
  /** The step the last first keys were all off by, and at which notes; null before the first. */
  private row: { off: number; tries: number; notes: Set<number>; blackForWhite: boolean } | null = null;
  /** The written notes missed since all was right: a player finds each by hunting, and presses the found key first next time. */
  private readonly missed = new Set<number>();
  /** With a shift noticed: how many first keys in a row, right or wrong, were not off by it. */
  private against = 0;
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
   * nothing is learned. `run` names the pass; `key` is the key that plays the note on a short piano (rule 7).
   */
  judged(event: Pick<NoteJudged, 'midi' | 'verdict' | 'stepIndex'>, note: number | null, run: string, key: number | null = note): void {
    const step = `${run}/${event.stepIndex}`;
    if (step === this.lastStep) return;
    this.lastStep = step;
    if (note === null || key === null) return;
    if (event.verdict === 'correct') this.right(note);
    else this.wrong(event.midi - key, note, isWhiteKey(note) && !isWhiteKey(event.midi));
  }

  /** A learning run stops at a wrong key and starts again before it, so notes found by hunting come right in between. */
  private right(note: number): void {
    if (this.missed.has(note)) this.notThis();
    else this.forget();
  }

  private wrong(off: number, note: number, blackForWhite: boolean): void {
    if (this.shiftNow !== 0) {
      if (off === this.shiftNow) this.against = 0;
      else this.notThis();
    }
    if (this.row?.off !== off) {
      // a row begun by another step: the notes of the one before stay known only while its shift is shown
      if (this.shiftNow === 0) this.missed.clear();
      this.row = null;
    }
    if (Math.abs(off) > SHIFT_RULES.farthest) return;
    this.missed.add(note);
    this.row ??= { off, tries: 0, notes: new Set(), blackForWhite: false };
    const { row } = this;
    row.tries++;
    row.notes.add(note);
    // a hand laid beside its place on the white keys misses by one step for a while too, and plays white for a written black;
    // a black key for a written white one it does not play
    row.blackForWhite ||= blackForWhite;
    if (row.tries < SHIFT_RULES.inARow || row.notes.size < SHIFT_RULES.differentNotes || !row.blackForWhite) return;
    this.shiftNow = off;
    this.against = 0;
  }

  /** One first key that the shift noticed does not explain: a slip or a found key, or the piano was put right. */
  private notThis(): void {
    if (this.shiftNow === 0 || ++this.against < SHIFT_RULES.againstInARow) return;
    // its evidence goes with it, or one slip by the same step would bring the sign back
    if (this.row?.off === this.shiftNow) this.row = null;
    this.shiftNow = 0;
    this.against = 0;
  }

  private forget(): void {
    this.row = null;
    this.missed.clear();
    this.against = 0;
    this.shiftNow = 0;
  }
}

/** The one watch of the piano attached now: what it noticed holds from one piece to the next. */
export const PIANO_SHIFT = new ShiftWatch();
