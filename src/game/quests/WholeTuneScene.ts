import type { Chart } from '../../core/chart';
import type { JudgeEvent, NoteEvent, NoteJudged } from '../../core/judge';
import { contextOf } from '../context';
import { PlaySession, type PlaySessionOptions } from '../practice/PlaySession';
import { TuneRoundsScene, type TuneRound } from './TuneRoundsScene';

/** What was played so far: whether the round still may count, and whether it counts. */
interface Run { readonly holds: boolean; readonly counts: boolean }

/**
 * Rounds in which the whole tune stands on the staff and no note is missing: what is asked is how it is played (a steady beat,
 * ft_1_77; joined and short notes, ft_1_91). The first right key begins it, and from there nothing else sounds; after each key
 * what was played is measured again.
 */
export abstract class WholeTuneScene<S extends string, Step extends { readonly id: S }, Round extends TuneRound & { readonly tune: Chart }> extends TuneRoundsScene<S, Step, Round> {
  /** The judge's events of the round so far. */
  protected judged: JudgeEvent[] = [];
  /** The student has struck the first note: from then on nothing else sounds. */
  private begun = false;

  /** What was played so far, as `measure` last found it. */
  protected abstract readonly run: Run;
  protected abstract measure(): void;

  /** The round's tune on a staff of its own, with what this trainer shows over it. */
  protected openStaff(options: Partial<PlaySessionOptions> = {}): PlaySession {
    this.begun = false;
    this.judged = [];
    this.session?.destroy();
    this.session = new PlaySession(this, {
      asWritten: true,
      chart: this.round.tune,
      hints: { noteNames: false, fingers: false },
      keyboard: this.judgeKeys,
      awaitedKeys: (step) => contextOf(this).awaited?.(step),
      callbacks: {
        onEvents: (events) => { this.judged.push(...events); this.measureAgain(); },
        onJudged: (event, state) => { this.session?.feedback(event, state); this.answered(event); },
        onCompleted: () => this.finish(),
      },
      ...options,
    });
    this.measure();
    return this.session;
  }

  /** The first right key begins the tune: what sounds stops, and nothing is redrawn under the student's hands. */
  protected override beforeJudged(event: NoteEvent): void {
    if (this.begun || event.kind !== 'on' || event.velocity === 0 || !this.isRight(event.midi)) return;
    this.begun = true;
    this.hush(event.midi);
  }

  /** Once the round cannot count any more, leaving it does not save the row. */
  protected measureAgain(): void {
    const before = this.counts();
    this.measure();
    this.keepMiss(before);
  }

  /** While the tune is played, whether it still can. */
  protected counts(): boolean {
    return this.run.holds;
  }

  /** The end's tick is for a round that counted. */
  protected override get allCame(): boolean {
    return this.run.counts;
  }

  protected override get inTime(): boolean {
    return this.begun && this.phase === 'play';
  }

  protected placeOf(_sounds: 'asked' | 'whole', index: number): number {
    return index;
  }

  /** Every note stands on the staff, and none is an empty place. */
  protected override get emptyPlaces(): boolean {
    return false;
  }

  protected get missing(): number[] {
    return [];
  }

  protected override get askedNow(): number[] {
    return this.phase === 'play' ? [...(this.session?.controller.getState().awaiting ?? [])] : [];
  }

  protected get lastPlace(): number {
    const { notes } = this.round.tune;
    return notes.reduce((last, n, i) => (n.tick > notes[last]!.tick ? i : last), 0);
  }

  protected isRight(midi: number): boolean {
    return this.askedNow.some((i) => this.round.tune.notes[i]!.midi === midi);
  }

  /** A wrong key shows on the staff as anywhere; there is nothing else it missed. */
  protected missOf(): null {
    return null;
  }

  protected override meantFor(event: NoteJudged): number {
    return event.verdict === 'wrong' ? this.askedNow[0]! : event.noteIndex;
  }
}
