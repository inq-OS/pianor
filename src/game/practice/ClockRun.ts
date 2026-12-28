import type { GameAudio } from '../../io/audio';
import { ClickAfterHold } from './clickAfterHold';
import type { PlaySession } from './PlaySession';

/**
 * A tune played on the clock (Tempo mode) on a screen of its own: every frame its judge is told how far the keys have come, the
 * count-in clicks and tells its beats, the click goes on, and the notes the clock has passed turn grey.
 */
export class ClockRun {
  private clicking = false;
  private stopped = false;
  private readonly afterHold = new ClickAfterHold();
  /** The beat of the count-in shown now. */
  private counted: number | null = null;

  /** `count`: a beat of the count-in has come, from 1; null once it is over. */
  constructor(private readonly audio: Pick<GameAudio, 'clock' | 'metronome'>, private readonly count: (beat: number | null) => void) {}

  /** Once a frame, until the tune is over. */
  tick(session: PlaySession): void {
    const { clock, metronome } = this.audio, now = clock.nowMs();
    session.advance(clock.keysUntilMs());
    const { transport } = session;
    // the tune may have ended just now, and the run with it: nothing starts again
    if (this.stopped || !transport?.started) return;
    if (!this.clicking) {
      const plan = transport.metronome();
      if (plan) metronome.start(plan);
      this.clicking = plan !== null;
    }
    const again = this.afterHold.update(transport, now);
    if (again && this.clicking) metronome.start(again);
    const beat = transport.countIn(now)?.inBar ?? null;
    if (beat !== this.counted) {
      this.counted = beat;
      this.count(beat === null ? null : beat + 1);
    }
    session.movePlayhead(now);
  }

  stop(): void {
    this.stopped = true;
    if (this.clicking) this.audio.metronome.stop();
    this.clicking = false;
  }
}
