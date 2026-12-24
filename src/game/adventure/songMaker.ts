import type Phaser from 'phaser';
import { Random } from '../../core/random';
import { songInSteps, type Song, type SongRequest } from '../../core/lastword';

/** How long a frame may work on the song (ms), and how often it does. */
const WORK_MS = 5;
const EVERY_MS = 16;

/**
 * Makes the song of "The last word" while the student still talks with the character (ft_1_85 rule 2): a little in every
 * frame, so the picture never stops; what is left is made at once when the game opens before it is done.
 */
export class SongMaker {
  private readonly steps: Generator<undefined, Song>;
  private made: Song | null = null;
  private readonly timer: Phaser.Time.TimerEvent;

  constructor(scene: Phaser.Scene, readonly ask: SongRequest, readonly seed: string) {
    this.steps = songInSteps(ask, Random.derive(seed, 'song'));
    this.timer = scene.time.addEvent({ delay: EVERY_MS, loop: true, callback: () => {
      const until = performance.now() + WORK_MS;
      while (!this.made && performance.now() < until) this.step();
      if (this.made) this.timer.remove();
    } });
  }

  private step(): void {
    const { done, value } = this.steps.next();
    if (done) this.made = value;
  }

  /** The song, finished now if it is not. */
  song(): Song {
    this.timer.remove();
    while (!this.made) this.step();
    return this.made;
  }

  stop(): void {
    this.timer.remove();
  }
}
