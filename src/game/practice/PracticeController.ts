import type { Chart } from '../../core/chart';
import { onPianoKeys } from '../../core/piano/standIn';
import { SentTwice, WaitMode, type Hints, type JudgeEvent, type NoteEvent, type NoteJudged, type PieceResult, type PlayMode, type PlayState } from '../../core/judge';
import type { KeyboardInput, Unsubscribe } from '../../io/keyboard';

export interface PracticeCallbacks {
  /** After every key event that changed something: progress, cursor and held keys are in `state`. */
  onChange(state: PlayState): void;
  /** For each judged note (right or wrong), for feedback. */
  onJudged(event: NoteJudged, state: PlayState): void;
  onCompleted(result: PieceResult): void;
  /** Every judge event of a key press, before the callbacks above: for listeners that need bars too. */
  onEvents?(events: readonly JudgeEvent[], state: PlayState): void;
}

/**
 * Connects a keyboard to a play-mode judge (Wait unless another mode is given) and reports back. No Phaser and no rules
 * of its own: the judge decides, scenes draw. A mode that runs on the clock (Tempo) is told the time by `advance`, which the
 * scene calls every frame. On a piano shorter than the chart, its keys stand in for the notes it lacks (ft_1_89 rule 7). Tested without a screen.
 */
export class PracticeController {
  private readonly mode: PlayMode;
  private readonly unsubscribe: Unsubscribe;
  private disposed = false;
  private readonly afterEnd: NoteEvent[] = [];
  private readonly twice = new SentTwice();

  constructor(chart: Chart, keyboard: KeyboardInput, private readonly callbacks: PracticeCallbacks, hints?: Hints, mode?: PlayMode, standIns = true) {
    const judge = mode ?? new WaitMode(chart, hints ? { hints } : {});
    this.mode = standIns ? onPianoKeys(chart, judge) : judge;
    this.unsubscribe = keyboard.onNote((event) => this.hear(event));
  }

  /** A key as the keyboard sends it; also one the lap before left to this one (`keysAfterEnd`). */
  hear(event: NoteEvent): void {
    if (this.disposed) return;
    const events = this.mode.handle(event);
    this.keepAfterEnd(event, events);
    this.dispatch(events, true); // every key changes the held keys
  }

  /**
   * Let the mode's clock reach `nowMs` (Tempo mode closes the notes whose time is over): the moment the keys have come up to
   * (`SongClock.keysUntilMs`), never the clock now. Wait mode does nothing.
   */
  advance(nowMs: number): void {
    if (this.disposed || !this.mode.advance) return;
    this.dispatch(this.mode.advance(nowMs), false);
  }

  /** Where the piece stands at `nowMs`, for the playhead (`PlayMode.standsAt`). */
  standsAt(nowMs: number): number {
    return this.mode.standsAt?.(nowMs) ?? nowMs;
  }

  /**
   * The keys pressed once the last step was over, and what followed them: in a looped section the next lap's, whose judge
   * hears them first (core_03.AC4), or an early first note would be lost with this one. The list goes on filling until `dispose`.
   */
  get keysAfterEnd(): readonly NoteEvent[] {
    return this.afterEnd;
  }

  private keepAfterEnd(event: NoteEvent, events: readonly JudgeEvent[]): void {
    // the last key sent twice is no key of the next lap, whose judge could not tell: it never heard the first
    if (this.twice.again(event)) return;
    if (this.afterEnd.length === 0) {
      if (event.kind === 'off' || event.velocity === 0 || events.some((e) => e.type === 'NoteJudged') || !this.mode.getState().done) return;
    }
    this.afterEnd.push(event);
  }

  private dispatch(events: JudgeEvent[], always: boolean): void {
    if (events.length === 0 && !always) return;
    const state = this.mode.getState();
    if (events.length > 0) this.callbacks.onEvents?.(events, state);
    let completed: PieceResult | null = null;
    for (const judged of events) {
      if (judged.type === 'NoteJudged') this.callbacks.onJudged(judged, state);
      else if (judged.type === 'PieceCompleted') completed = judged.result;
    }
    this.callbacks.onChange(state);
    if (completed) this.callbacks.onCompleted(completed);
  }

  getState(): PlayState {
    return this.mode.getState();
  }

  /** The student is back at the keys after a pause that is not theirs (`PlayMode.resumed`). */
  resumed(): void {
    this.mode.resumed?.();
  }

  setHints(hints: Hints): void {
    this.mode.setHints?.(hints);
  }

  dispose(): void {
    this.disposed = true;
    this.unsubscribe();
  }
}
