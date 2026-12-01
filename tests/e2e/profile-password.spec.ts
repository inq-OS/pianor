// Covers ft_1_07.AC12, ft_1_07.AC13.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScene, clickButton, clickToolbar, expectNoErrors, leaveRoom, openGame, openSettings, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';

// A player's own password or PIN (d316): set in the player's settings, asked on the main menu, removed with it.
test.describe('a player\'s own password', () => {
  const pick = async (page: Page, name: string) => {
    await waitForScene(page, 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, name));
  };
  const toPasswordScreen = async (page: Page, key: string) => {
    if ((await activeScene(page)) !== 'settings') await openSettings(page);
    await expect.poll(() => sceneButton(page, 'settings', key)).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'settings', await sceneButton(page, 'settings', key));
    await waitForScene(page, 'profilePassword');
  };

  test('ft_1_07.AC12 ft_1_07.AC13 a password set in the settings is asked on the main menu, and opens the player only when right', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await pick(page, 'TUVI');
    await waitForScene(page, 'profile');
    // no password yet: only the new one, twice
    await toPasswordScreen(page, 'My password: none');
    expect((await sceneTexts(page, 'profilePassword')).filter((text) => text.startsWith('Old password:'))).toEqual([]);
    expect((await sceneTexts(page, 'profilePassword')).filter((text) => text.startsWith('New password'))).toHaveLength(2);
    await page.keyboard.type('4711');
    await page.keyboard.press('Enter');
    await page.keyboard.type('4711');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'settings');
    await expect.poll(() => sceneButton(page, 'settings', 'My password: on')).toBeGreaterThanOrEqual(0);
    // another player still opens with no question
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profile');
    await leaveRoom(page);
    await pick(page, 'VINT');
    await waitForScene(page, 'profile');
    await leaveRoom(page);
    // the locked player asks for the password; a wrong one stays at the gate
    await pick(page, 'TUVI');
    await waitForScene(page, 'profileGate');
    expect(await sceneTexts(page, 'profileGate')).toContain('Password for TUVI');
    await page.keyboard.type('1234');
    await page.keyboard.press('Enter');
    await expect.poll(() => sceneTexts(page, 'profileGate')).toContain('Wrong password. Try again.');
    await page.keyboard.type('4711');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'profile');
    expect(await page.evaluate(() => (window.__game.registry.get('context') as { profiles: { profile: { name: string } } }).profiles.profile.name)).toBe('TUVI');
    expectNoErrors(errors);
  });

  test('ft_1_07.AC12 the owner removes the password only with it, and the player then opens with no question', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await pick(page, 'TUVI');
    await waitForScene(page, 'profile');
    await toPasswordScreen(page, 'My password: none');
    await page.keyboard.type('77');
    await page.keyboard.press('Enter');
    await page.keyboard.type('77');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'settings');
    await toPasswordScreen(page, 'My password: on');
    expect((await sceneTexts(page, 'profilePassword')).filter((text) => text.startsWith('Old password:'))).toHaveLength(1);
    // a wrong old password removes nothing
    await page.keyboard.type('78');
    await clickButton(page, 'profilePassword', await sceneButton(page, 'profilePassword', 'No password'));
    await expect.poll(() => sceneTexts(page, 'profilePassword')).toContain('The old password is wrong.');
    await page.keyboard.type('77');
    await clickButton(page, 'profilePassword', await sceneButton(page, 'profilePassword', 'No password'));
    await waitForScene(page, 'settings');
    await expect.poll(() => sceneButton(page, 'settings', 'My password: none')).toBeGreaterThanOrEqual(0);
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profile');
    await leaveRoom(page);
    await pick(page, 'TUVI');
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });
});
