import type { Page } from '@playwright/test';

/** Without a GPU the tests' game draws one frame in this many; every frame still runs. */
const DRAW_EVERY = 3;

/**
 * Lets the game of a test skip drawing on most frames. Without a GPU the drawing takes most of the processor, and a test reads
 * the game's state, not its pixels: with one frame in three drawn the same tests took 30% less time. Every step of the loop
 * still runs (input, timers, scenes), and a picture is at most two frames old. The visual area draws every frame.
 */
export async function drawLess(page: Page): Promise<void> {
  await page.addInitScript((every) => {
    interface Drawing { preRender(): void; postRender(): void }
    interface Game { isRunning?: boolean; renderer?: Drawing | null; scene: { render(renderer: unknown): void } }
    const wait = setInterval(() => {
      const game = (window as unknown as { __game?: Game }).__game;
      const drawing = game?.renderer;
      if (!game || !drawing || game.isRunning !== true) return;
      clearInterval(wait);
      const before = drawing.preRender.bind(drawing), scenes = game.scene.render.bind(game.scene), after = drawing.postRender.bind(drawing);
      let frame = 0, draws = true;
      drawing.preRender = () => {
        draws = frame++ % every === 0;
        if (draws) before();
      };
      game.scene.render = (renderer) => { if (draws) scenes(renderer); };
      drawing.postRender = () => { if (draws) after(); };
    }, 5);
  }, DRAW_EVERY);
}
