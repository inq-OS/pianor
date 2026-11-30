import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, goToMainMenu, openGame, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';

/** The teacher's screen, opened with the default password. */
async function openTeacher(page: Page): Promise<void> {
  await goToMainMenu(page);
  await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
}

const words = async (page: Page) => (await sceneTexts(page, 'teacherHome')).join(' ');

test.describe('errands from home on the teacher\'s screen (ft_Y_17)', () => {
  test('ft_Y_17.AC9 the helper asks for the teacher\'s own password first, while it is the default', async ({ page }) => {
    const errors = await openGame(page);
    await openTeacher(page);
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Home'));
    await waitForScene(page, 'teacherHome');
    await expect.poll(() => words(page)).toContain('own teacher password');
    expect(await words(page)).not.toContain('Turn on');
    expectNoErrors(errors);
  });

  test('ft_Y_17.AC1 the helper turns on, a pairing code opens the parent\'s page with the players, and it turns off', async ({ page, context }) => {
    const errors = await openGame(page);
    await openTeacher(page);
    await page.evaluate(() => window.__game.registry.get('context').teacher.lock.changePassword('pianor', 'kodu', 'kodu'));
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Home'));
    await waitForScene(page, 'teacherHome');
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
