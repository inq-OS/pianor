import type { Chart } from '../../core/chart';
import { awaitedStep } from '../../core/autoplay';
import { TempoMode, type JudgeEvent, type PieceResult, type PlayState } from '../../core/judge';
import { Transport } from '../../core/transport/transport';
import type { KeyboardInput } from '../../io/keyboard';
import { PracticeController } from '../practice/PracticeController';

export type Awaited = ReturnType<typeof awaitedStep>;

export interface RoundsHandlers {
  /** The notes of round `round` (from 0) as judged so far, and the key awaited now. */
  changed(round: number, state: PlayState, awaited: Awaited): void;
  events(events: readonly JudgeEvent[]): void;
  /** Round `round` was played to its end. */
  over(round: number, result: PieceResult): void;
}

/** The clocks of `count` rounds of `chart` from `atMs`: a bar is counted in, then each round begins on the beat the last one ends on. */
export function lapsFrom(chart: Chart, percent: number, count: number, atMs: number): Transport[] {
  const laps: Transport[] = [];
  while (laps.length < count) {
    const before = laps.at(-1), lap = new Transport(chart, { tempoPercent: percent, ...(before ? { countInBars: 0 } : {}) });
    if (before) lap.startAtTick(0, before.endMs!);
    else lap.start(atMs);
    laps.push(lap);
  }
  return laps;
}

/**
 * The student's part in rounds that follow each other without a gap (ft_1_83), each judged in time as a loop's laps are: the keys
 * pressed over the seam, while the last note of a round is still held, are the next round's. No screen: `BandView` draws it.
 */
export class BandRounds {
  private controller: PracticeController | null = null;
  private round = -1;

  constructor(private readonly chart: Chart, private readonly keyboard: KeyboardInput, private readonly laps: readonly Transport[], private readonly mark: string, private readonly on: RoundsHandlers) {
    this.next([]);
  }

  /** The clock of the round played now; null once all are over. */
  get transport(): Transport | null {
    return this.controller ? this.laps[this.round] ?? null : null;
  }

  /** The time the keys have come up to (`SongClock.keysUntilMs`). */
  advance(ms: number): void {
    this.controller?.advance(ms);
  }

  stop(): void {
    this.controller?.dispose();
    this.controller = null;
  }

  private next(keys: PracticeController['keysAfterEnd']): void {
    const { chart, mark } = this, round = (this.round += 1), lap = this.laps[round];
    if (!lap) return;
    const tell = (state: PlayState) => this.on.changed(round, state, awaitedStep(chart, state, mark, (tick) => lap.timeOfTick(tick)));
    // only the last round waits for its last key to come up
    const mode = new TempoMode(chart, lap, { loop: round < this.laps.length - 1 });
    const controller = new PracticeController(chart, this.keyboard, {
      onChange: tell,
      onJudged: () => undefined,
      onCompleted: (result) => {
        this.stop();
        this.on.over(round, result);
        this.next(controller.keysAfterEnd);
      },
      onEvents: (events) => this.on.events(events),
    }, undefined, mode);
    this.controller = controller;
    tell(controller.getState());
    for (const key of keys) controller.hear(key);
  }
}
