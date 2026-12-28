import { expect, test } from './fixtures';
import { expectNoErrors, openGame } from './helpers';

/** What the tests change in the game to leave out painting (`drawLess.ts`). */
test('the lighter drawing is set up once, also under a clock the test sets', async ({ page }) => {
  await page.clock.install({ time: new Date(1999, 11, 15, 12, 0, 0) });
  const errors = await openGame(page);
  const same = await page.evaluate(async () => {
    const renderer = (window.__game as unknown as { renderer: { preRender: unknown } }).renderer;
    const before = renderer.preRender;
    await new Promise((resolve) => { setTimeout(resolve, 300); });
    return renderer.preRender === before;
  });
  expect(same).toBe(true);
  expectNoErrors(errors);
});

test('a picture a test takes shows the screen as it is now, though the game hardly paints', async ({ page }) => {
  const errors = await openGame(page);
  const colour = async (fill: number) => {
    await page.evaluate((c) => {
      const scene = window.__game.scene.getScenes(true)[0]!;
      scene.add.rectangle(0, 0, 4000, 4000, c).setDepth(1e6);
    }, fill);
    return page.screenshot({ clip: { x: 300, y: 300, width: 8, height: 8 } });
  };
  const red = await colour(0xff0000);
  expect((await colour(0x0000ff)).equals(red)).toBe(false);
  expect((await colour(0xff0000)).equals(red)).toBe(true);
  expectNoErrors(errors);
});
