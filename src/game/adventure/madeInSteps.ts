import type Phaser from 'phaser';

/** How long a frame may work (ms), and how often it does. */
const WORK_MS = 5;
const EVERY_MS = 16;

/**
 * Makes the music of a game while the student still talks with the character (ft_1_85 rule 2, ft_1_86 rule 1): a little in
 * every frame, so the picture never stops; what is left is made at once when the game opens before it is done. `after`: it
 * begins once that one is made, so a frame never works for two.
 */
export class MadeInSteps<T> {
  private result: { readonly value: T } | null = null;
  private stopped = false;
  private readonly timer: Phaser.Time.TimerEvent;

  constructor(scene: Phaser.Scene, private readonly steps: Generator<undefined, T>, after?: MadeInSteps<unknown>) {
    this.timer = scene.time.addEvent({ delay: EVERY_MS, loop: true, callback: () => {
      if (after?.busy) return;
      const until = performance.now() + WORK_MS;
      while (!this.result && performance.now() < until) this.step();
      if (this.result) this.timer.remove();
    } });
  }

  private step(): void {
    const next = this.steps.next();
    if (next.done) this.result = { value: next.value };
  }

  /** Still at work: neither done nor stopped. */
  private get busy(): boolean {
    return !this.result && !this.stopped;
  }

  /** What is made, finished now if it is not. */
  made(): T {
    this.timer.remove();
    while (!this.result) this.step();
    return this.result.value;
  }

  stop(): void {
    this.stopped = true;
    this.timer.remove();
  }
}
