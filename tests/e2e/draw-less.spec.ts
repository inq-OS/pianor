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
