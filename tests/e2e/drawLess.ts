import type { Page } from '@playwright/test';

/** Without a GPU the tests' game paints the screen in one frame of this many; every frame still runs whole. */
const PAINT_EVERY = 3;

/**
 * Lets the game of a test leave out painting the screen on most frames. Without a GPU the processor fills the pixels, which is
 * most of its work, and a test reads the game's state, not its pixels. Only the last step goes: the calls that paint the
 * canvas itself. Phaser's whole frame still runs (steps, render lists, which decide what a press hits, events, textures drawn
 * off screen), so the game cannot tell; leaving out Phaser's own drawing instead made presses miss and crashed the page.
 * The canvas keeps its last picture, at most two frames old. The visual area paints every frame.
 */
export async function drawLess(page: Page): Promise<void> {
  await page.addInitScript((every) => {
    interface Renderer { gl?: WebGLRenderingContext; snapshotState?: { callback: unknown }; preRender(): void }
    // a clock the test sets replaces `clearInterval`, and its own cannot end this timer: kept from before, and done once whatever happens
    const end = window.clearInterval.bind(window);
    let done = false;
    const wait = setInterval(() => {
      if (done) return;
      const renderer = (window as unknown as { __game?: { isRunning?: boolean; renderer?: Renderer | null } }).__game?.renderer;
      const gl = renderer?.gl;
      if (!renderer || !gl) return;
      done = true;
      end(wait);
      let frame = 0, paints = true, offScreen = false;
      const start = renderer.preRender.bind(renderer);
      renderer.preRender = () => {
        // a picture of the canvas asked for by the game needs its frame
        paints = frame++ % every === 0 || Boolean(renderer.snapshotState?.callback);
        start();
      };
      const bind = gl.bindFramebuffer.bind(gl);
      gl.bindFramebuffer = (target, buffer) => { offScreen = buffer !== null; bind(target, buffer); };
      const clear = gl.clear.bind(gl), elements = gl.drawElements.bind(gl), arrays = gl.drawArrays.bind(gl);
      gl.clear = (mask) => { if (paints || offScreen) clear(mask); };
      gl.drawElements = (mode, count, type, offset) => { if (paints || offScreen) elements(mode, count, type, offset); };
      gl.drawArrays = (mode, first, count) => { if (paints || offScreen) arrays(mode, first, count); };
    }, 5);
  }, PAINT_EVERY);
}
