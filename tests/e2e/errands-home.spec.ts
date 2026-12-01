// Covers ft_Y_17.AC1, ft_Y_17.AC9, ft_Y_20.AC6.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, goToMainMenu, openGame, pickUnderGear, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';

/** Makes the active player a power user (d317): their own password `kodu`, and the admin's mark. */
async function makePowerUser(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const ctx = window.__game.registry.get('context') as {
      profiles: { profile: { id: string } };
      profileLocks: { setPassword: (id: string, old: string, next: string, repeat: string) => Promise<string> };
      powerUsers: { setMarked: (id: string, on: boolean) => Promise<void>; refresh: (id: string) => Promise<boolean> };
    };
    const id = ctx.profiles.profile.id;
    await ctx.profileLocks.setPassword(id, '', 'kodu', 'kodu');
    await ctx.powerUsers.setMarked(id, true);
    await ctx.powerUsers.refresh(id);
  });
}

/** The errand manager, from the gear on the main menu, opened with the power user's own password. */
async function openErrands(page: Page): Promise<void> {
  await makePowerUser(page);
  await goToMainMenu(page);
  await pickUnderGear(page, 'Errands');
  await waitForScene(page, 'powerUserGate');
  await page.keyboard.type('kodu');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacherHome');
}

const words = async (page: Page) => (await sceneTexts(page, 'teacherHome')).join(' ');

test.describe('the errand manager of a power user (ft_Y_17, ft_Y_20)', () => {
  // one home file on the test server for every page: a test that turns the helper on must not run beside one in a room
  test.describe.configure({ mode: 'serial' });

  test('ft_Y_20.AC6 the teacher\'s screen has no errands any more', async ({ page }) => {
    const errors = await openGame(page);
    await goToMainMenu(page);
    await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    expect(await sceneButton(page, 'teacher', 'Home')).toBe(-1);
    expectNoErrors(errors);
  });

  test('ft_Y_20.AC6 a player who is not a power user finds no errands under the gear', async ({ page }) => {
    const errors = await openGame(page);
    await goToMainMenu(page);
    await clickButton(page, 'profiles', await profileButton(page, 'Credits and admin'));
    await expect.poll(() => profileButton(page, 'Admin')).toBeGreaterThanOrEqual(0);
    expect(await profileButton(page, 'Errands')).toBe(-1);
    expectNoErrors(errors);
  });

  test('ft_Y_20.AC6 a wrong password keeps the errand manager shut', async ({ page }) => {
    const errors = await openGame(page);
    await makePowerUser(page);
    await goToMainMenu(page);
    await pickUnderGear(page, 'Errands');
    await waitForScene(page, 'powerUserGate');
    await page.keyboard.type('vale');
    await page.keyboard.press('Enter');
    await expect.poll(() => sceneTexts(page, 'powerUserGate')).toContain('Wrong password. Try again.');
    expectNoErrors(errors);
  });

  test('ft_Y_17.AC1 the helper turns on, a pairing code opens the parent\'s page with the players, and it turns off', async ({ page, context }) => {
    const errors = await openGame(page);
    await openErrands(page);
    await expect.poll(() => words(page)).toContain('Turn');
    if ((await words(page)).includes('Turn off')) {
      await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn off'));
      await expect.poll(() => words(page)).toContain('Turn on');
    }
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn on'));
    await expect.poll(() => words(page)).toContain('Helper on');
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'New pairing code'));
    // a code made before (an earlier run) unpairs every phone: asked first
    if (await page.evaluate(() => window.__game.scene.getScene('teacherHome').shown.askingCode)) {
      await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Yes'));
    }
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('teacherHome').shown.key)).toMatch(/^[0-9a-f]{32}$/);
    const shown = await page.evaluate(() => window.__game.scene.getScene('teacherHome').shown);
    // the code on the page, or (a machine with no home network) the words that say so
    expect(shown.code || (await words(page)).includes('No home network')).toBe(true);
    const parent = await context.newPage();
    await parent.goto(`http://127.0.0.1:${shown.status!.homePort}/?lang=en#k=${shown.key!}`);
    await expect(parent.getByRole('heading', { name: 'Errands from home' })).toBeVisible();
    await expect(parent.getByRole('button', { name: '+ New list' })).toBeVisible();
    // the key left the address once kept
    expect(new URL(parent.url()).hash).toBe('');
    await parent.close();
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn off'));
    await expect.poll(() => words(page)).toContain('Helper off');
    expectNoErrors(errors);
  });
});
