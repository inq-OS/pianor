// Covers ft_1_07.AC12, ft_1_07.AC13, ft_1_07.AC17, ft_1_26.AC10.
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
    // a framed box under each name, none for the old password
    expect(await page.evaluate(() => (window.__game.scene.getScene('profilePassword').root.list as { name: string }[]).map((o) => o.name).filter((n) => n.startsWith('passwordBox:')))).toEqual(['passwordBox:1', 'passwordBox:2']);
    await page.screenshot({ path: 'test-results/password-boxes.png' });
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

  test('a phone\'s or tablet\'s own keyboard sets a password: one see-through field over the box being written in, Enter moves on', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await pick(page, 'TUVI');
    await waitForScene(page, 'profile');
    await toPasswordScreen(page, 'My password: none');
    const field = page.locator('#password-change-field');
    await expect(field).toHaveAttribute('type', 'password');
    // a page in a frame cannot take the focus at once: a press on the screen gives it to the field
    await page.evaluate(() => (document.getElementById('password-change-field') as HTMLInputElement).blur());
    const canvas = (await page.locator('canvas').boundingBox())!;
    await page.mouse.click(canvas.x + canvas.width * 0.5, canvas.y + canvas.height * 0.8);
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('password-change-field');
    // a press on the other box writes there, and back
    const pressBox = async (i: number) => {
      const at = await page.evaluate((name) => {
        const scene = window.__game.scene.getScene('profilePassword');
        const box = (scene.root.list as { name: string; getBounds: () => { centerX: number; centerY: number } }[]).find((o) => o.name === name)!.getBounds();
        return { x: box.centerX / scene.scale.width, y: box.centerY / scene.scale.height };
      }, `passwordBox:${i}`);
      await page.mouse.click(canvas.x + at.x * canvas.width, canvas.y + at.y * canvas.height);
    };
    await field.fill('47');
    await pressBox(2);
    await expect(field).toHaveValue('');
    await pressBox(1);
    await expect(field).toHaveValue('47');
    // a soft keyboard writes text, not key names; its Enter moves to the next box, which starts empty
    await field.fill('4711');
    await page.keyboard.press('Enter');
    await expect(field).toHaveValue('');
    await field.fill('4711');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'settings');
    await expect.poll(() => sceneButton(page, 'settings', 'My password: on')).toBeGreaterThanOrEqual(0);
    await expect(field).toHaveCount(0);
    expectNoErrors(errors);
  });

  test('ft_1_07.AC12 a player removes their password only with it, and then opens with no question', async ({ page }) => {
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

// The admin pages from any player (ft_1_07.AC17): the wrench on the settings toolbar asks the admin password and comes back.
test('ft_1_07.AC17 the wrench on the settings of a player asks the admin password, opens the admin screen, and Back returns to the settings', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await waitForScene(page, 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
  await waitForScene(page, 'profile');
  await openSettings(page);
  await expect.poll(() => sceneButton(page, 'settings', 'Admin')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'settings', await sceneButton(page, 'settings', 'Admin'));
  await waitForScene(page, 'adminGate');
  // Back on the gate goes back to the settings, not to the main menu
  await clickToolbar(page, 'back');
  await waitForScene(page, 'settings');
  await clickButton(page, 'settings', await sceneButton(page, 'settings', 'Admin'));
  await waitForScene(page, 'adminGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'admin');
  await clickToolbar(page, 'back');
  await waitForScene(page, 'settings');
  // open now: the wrench goes straight in
  await clickButton(page, 'settings', await sceneButton(page, 'settings', 'Admin'));
  await waitForScene(page, 'admin');
  expectNoErrors(errors);
});

// The teacher's screen from any player (ft_1_26.AC10): the academic hat on the settings toolbar, beside the wrench.
test('ft_1_26.AC10 the hat on the settings of a player asks the password of the teacher, opens her screen, and Back returns to the settings', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await waitForScene(page, 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
  await waitForScene(page, 'profile');
  await openSettings(page);
  await expect.poll(() => sceneButton(page, 'settings', 'Teacher')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'settings', await sceneButton(page, 'settings', 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await clickToolbar(page, 'back');
  await waitForScene(page, 'settings');
  await clickButton(page, 'settings', await sceneButton(page, 'settings', 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
  // Escape is her screen's Back
  await page.keyboard.press('Escape');
  await waitForScene(page, 'settings');
  expectNoErrors(errors);
});
