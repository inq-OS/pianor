// Covers ft_1_19.AC14 for the view under the water: what lives there moves, and the way up leaves it.
import { expect, test } from './fixtures';
import { activeScenes, clickButton, expectNoErrors, letGameRun, openGame, sceneButton, waitForScene } from './helpers';

test('ft_1_19.AC14 under the water the light, the bubbles and the fish move by day, and a press at the top leads up again', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&sky=day');
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('under-water'); });
  await waitForScene(page, 'under-water');
  await letGameRun(page, 3, 50);
  const first = await page.locator('canvas').screenshot();
  await letGameRun(page, 6, 100);
  expect(first.equals(await page.locator('canvas').screenshot())).toBe(false);
  const up = await sceneButton(page, 'under-water', 'Down to the water');
  expect(up).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'under-water', up);
  await expect.poll(() => activeScenes(page)).not.toContain('under-water');
  expectNoErrors(errors);
});
