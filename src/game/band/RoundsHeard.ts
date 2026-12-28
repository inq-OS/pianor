import type { Chart } from '../../core/chart';
import { Transport } from '../../core/transport';
import type { BandPlayer } from './BandPlayer';
import { playTogether, type PartTaken } from './musiciansUnder';

export interface RoundsInput {
  /** The student's part, on the piano. */
  readonly own: Chart;
  readonly percent: number;
  /** Who plays in each round. */
  readonly rounds: readonly (readonly PartTaken[])[];
}

/** The student's band as it is listened to (ft_1_83 rule 7, step 2): the tune in its rounds, each leading into the next without a gap. */
export class RoundsHeard {
  /** The round it is in, counted from 0. */
  round = 0;
  transport: Transport;
  private player: BandPlayer;

  constructor(private readonly input: RoundsInput, private readonly audio: Parameters<typeof playTogether>[2]) {
    this.transport = this.clock();
    this.player = this.play(null);
  }

  private clock(): Transport {
    return new Transport(this.input.own, { tempoPercent: this.input.percent, countInBars: 0 });
  }

  private play(before: BandPlayer | null): BandPlayer {
    const { own, percent, rounds } = this.input, parts = rounds[this.round]!, then = rounds[this.round + 1];
    return playTogether({ parts, own, percent, loops: then !== undefined, ...(then ? { then } : {}) }, this.transport, this.audio, before);
  }

  begin(atMs: number): void {
    this.transport.start(atMs);
  }

  /** Called every frame: `next` as a round has just led into another, `over` once the last has ended. */
  step(nowMs: number): 'plays' | 'next' | 'over' {
    const { endMs } = this.transport;
    if (endMs === null || nowMs < endMs) return 'plays';
    if (this.round + 1 >= this.input.rounds.length) return 'over';
    this.round++;
    this.transport = this.clock();
    // running before the players hear of it: they take a round up only where the one before ends
    this.transport.start(endMs);
    this.player = this.play(this.player);
    return 'next';
  }

  stop(): void {
    this.player.stop();
  }
}
