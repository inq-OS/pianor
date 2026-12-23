// Covers ft_Y_20.AC8: a power user looks at Keri as a student sees it, on the map and in a scene, and back.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { becomePowerUser, clickButton, expectNoErrors, letGameRun, openGame, sceneButton, waitForScene } from './helpers';

const AS_STUDENT = 'See Keri as a student does', SEE_ALL = 'See everyone again';

const oakThere = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { figures: Map<string, unknown> }).figures.has('puuvaim'));
const press = async (page: Page, scene: string, label: string) => {
  await expect.poll(() => sceneButton(page, scene, label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, scene, await sceneButton(page, scene, label));
};
const shot = async (page: Page, name: string) => {
  if (!process.env.SHOT_DIR) return;
  await letGameRun(page, 5, 100);
  await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` });
};

test.describe('a power user looks at Keri as a student (ft_Y_20)', () => {
  test('ft_Y_20.AC8 the eye on the map and in a scene leaves only those who stand there today, and brings everyone back', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await becomePowerUser(page);
    await press(page, 'profile', 'Door');
    await waitForScene(page, 'keriMap');
    await expect.poll(() => sceneButton(page, 'keriMap', AS_STUDENT)).toBeGreaterThanOrEqual(0);
    await shot(page, 'eye-map');
    await press(page, 'keriMap', 'Grassy knoll');
    await waitForScene(page, 'knoll');
    // nobody has practised yet, so only a power user sees the oak spirit
    await expect.poll(() => oakThere(page)).toBe(true);
    await shot(page, 'eye-off');
    await press(page, 'knoll', AS_STUDENT);
    await expect.poll(() => oakThere(page)).toBe(false);
    await shot(page, 'eye-on');
    // it stays so on the map, where it is turned back
    await page.keyboard.press('Escape');
    await waitForScene(page, 'keriMap');
    await press(page, 'keriMap', SEE_ALL);
    await press(page, 'keriMap', 'Grassy knoll');
    await waitForScene(page, 'knoll');
    await expect.poll(() => oakThere(page)).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_Y_20.AC8 another player has no eye', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await press(page, 'profile', 'Door');
    await waitForScene(page, 'keriMap');
    await letGameRun(page, 3, 50);
    expect(await sceneButton(page, 'keriMap', AS_STUDENT)).toBe(-1);
    expectNoErrors(errors);
  });
});
