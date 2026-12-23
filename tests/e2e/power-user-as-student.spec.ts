// Covers ft_Y_20.AC8: a power user looks at Keri as a student sees it, on the map and in a scene, and back.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { becomePowerUser, clickButton, expectNoErrors, letGameRun, openGame, sceneButton, waitForScene } from './helpers';

const AS_STUDENT = 'Only who a student meets now', SEE_ALL = 'See everyone again';

const oakThere = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { figures: Map<string, unknown> }).figures.has('puuvaim'));
/** How the button named `label` stands: lit or not, and how solid. */
const look = (page: Page, scene: string, label: string) => page.evaluate(({ scene, label }) => {
  const b = (window.__game.scene.getScene(scene) as unknown as { buttons: { options: { label: string }; active: boolean; panel: { alpha: number } }[] }).buttons.find((x) => x.options.label === label);
  return b ? { lit: b.active, solid: b.panel.alpha === 1 } : null;
}, { scene, label });
/** Whether a character here would teach a draft piece, with the test build's own drafts switch off. */
const teachesDrafts = (page: Page) => page.evaluate(() => {
  window.__game.registry.get('context').flags.draftsShown = false;
  return (window.__game.scene.getScene('knoll') as unknown as { teachable: (def: unknown) => string[] }).teachable({ id: 'nobody', phrases: { 1: ['grace-steps'] } }).length > 0;
});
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
  test('ft_Y_20.AC8 the student\'s face on the map and in a scene leaves only those who stand there today, and brings everyone back', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await becomePowerUser(page);
    await press(page, 'profile', 'Door');
    await waitForScene(page, 'keriMap');
    await expect.poll(() => sceneButton(page, 'keriMap', AS_STUDENT)).toBeGreaterThanOrEqual(0);
    await shot(page, 'face-map');
    await press(page, 'keriMap', 'Grassy knoll');
    await waitForScene(page, 'knoll');
    // nobody has practised yet, so only a power user sees the oak spirit
    await expect.poll(() => oakThere(page)).toBe(true);
    expect(await teachesDrafts(page)).toBe(true);
    expect(await look(page, 'knoll', AS_STUDENT)).toEqual({ lit: false, solid: true });
    await shot(page, 'face-off');
    // while somebody talks it is greyed and takes no press
    expect(await page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { talkTo: (id: string) => boolean }).talkTo('puuvaim'))).toBe(true);
    await expect.poll(() => look(page, 'knoll', AS_STUDENT)).toEqual({ lit: false, solid: false });
    await page.keyboard.press('Escape');
    await expect.poll(() => look(page, 'knoll', AS_STUDENT)).toEqual({ lit: false, solid: true });
    await press(page, 'knoll', AS_STUDENT);
    await expect.poll(() => oakThere(page)).toBe(false);
    expect(await teachesDrafts(page)).toBe(false);
    expect(await look(page, 'knoll', SEE_ALL)).toEqual({ lit: true, solid: true });
    await shot(page, 'face-on');
    // it stays so on the map, where it is turned back
    await page.keyboard.press('Escape');
    await waitForScene(page, 'keriMap');
    await press(page, 'keriMap', SEE_ALL);
    await press(page, 'keriMap', 'Grassy knoll');
    await waitForScene(page, 'knoll');
    await expect.poll(() => oakThere(page)).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_Y_20.AC8 another player does not have it', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await press(page, 'profile', 'Door');
    await waitForScene(page, 'keriMap');
    await letGameRun(page, 3, 50);
    expect(await sceneButton(page, 'keriMap', AS_STUDENT)).toBe(-1);
    await press(page, 'keriMap', 'Grassy knoll');
    await waitForScene(page, 'knoll');
    await letGameRun(page, 3, 50);
    expect(await sceneButton(page, 'knoll', AS_STUDENT)).toBe(-1);
    expectNoErrors(errors);
  });
});
