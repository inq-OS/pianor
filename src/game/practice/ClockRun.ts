import type { GameAudio } from '../../io/audio';
import type { PlaySession } from './PlaySession';

/**
 * A tune played on the clock (Tempo mode) on a screen of its own: every frame its judge is told how far the keys have come, the
 * count-in clicks and shows its beats over the staff, the click goes on, and the notes the clock has passed turn grey.
 */
export class ClockRun {
  private clicking = false;
  /** The beat of the count-in shown now. */
  private counted: number | null = null;

  constructor(private readonly audio: Pick<GameAudio, 'clock' | 'metronome'>) {}

  /** Once a frame, until the tune is over. */
  tick(session: PlaySession): void {
    const { clock, metronome } = this.audio, now = clock.nowMs();
    session.advance(clock.keysUntilMs());
    const { transport } = session;
    if (!transport?.started) return;
    if (!this.clicking) {
      const plan = transport.metronome();
      if (plan) metronome.start(plan);
      this.clicking = plan !== null;
    }
    const beat = transport.countIn(now)?.inBar ?? null;
    if (beat !== this.counted) {
      this.counted = beat;
      session.staffView?.setCountIn(beat === null ? null : beat + 1);
    }
    session.movePlayhead(now);
  }

  stop(): void {
    if (this.clicking) this.audio.metronome.stop();
    this.clicking = false;
  }
}
