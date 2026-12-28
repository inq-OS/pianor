import type Phaser from 'phaser';

/**
 * How the game's loop measures time (Phaser's `fps` config). The game's timers (a tooltip's delay, the teacher's arrival at
 * her hour, an exchange's pause between turns) follow real time, so each step gets the real time since the last one: Phaser's
 * smoothing would hold a step to one target frame while the window is not focused or while it starts, and replace a step
 * longer than 200 ms, so on a slow machine (a software GPU, a busy tablet) a 3 s timer took 35 s.
 * A long pause of the page (a hidden tab) does not jump ahead: Phaser pauses the loop while the page is hidden.
 *
 * `timerLoop` (`?loop=timer`, src/config.ts): the end-to-end tests on a machine without a GPU step the loop on a timer.
 */
export function gameLoopConfig(timerLoop: boolean): Phaser.Types.Core.FPSConfig {
  return { smoothStep: false, ...(timerLoop ? { forceSetTimeOut: true, target: 60 } : {}) };
}

/** A step that keeps throwing the same error is reported again only after this long (ms), so the log is not flooded every frame. */
export const REPEAT_REPORT_MS = 5000;

/**
 * Keeps the game's loop going when one step throws (Phaser asks for the next frame only after a step returns, so one error
 * left a black, frozen window): the error is handed to `report` and the next step runs. The same error thrown again is
 * reported once per `REPEAT_REPORT_MS`; a different one at once. Called from the game's `postBoot`, before Phaser binds
 * `step` to its loop.
 */
export function keepStepping(game: { step(time: number, delta: number): void }, report: (error: unknown) => void, now: () => number = () => performance.now()): void {
  const step = game.step.bind(game);
  let last: { text: string; at: number } | null = null;
  game.step = (time: number, delta: number) => {
    try {
      step(time, delta);
    } catch (error) {
      const text = String(error), at = now();
      if (last !== null && last.text === text && at - last.at < REPEAT_REPORT_MS) return;
      last = { text, at };
      report(error);
    }
  };
}
