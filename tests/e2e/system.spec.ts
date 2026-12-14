// Covers ft_1_63.AC7, ft_1_63.AC11.
import { expect, test } from './fixtures';
import { buttonPoint, expectNoErrors, openAdminPage, openGame, sceneButton } from './helpers';

/** The System config page (ft_1_63) with the simulated EZ-220: the page, its trial and its record, never the real keyboard's values. */

test.describe('the System config page (ft_1_63)', () => {
  test('ft_1_63.AC7 the admin opens System config beside the game, tries a value after seeing it old to new, and saves it', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openAdminPage(page);
    await expect.poll(() => sceneButton(page, 'admin', 'System config')).toBeGreaterThanOrEqual(0);
    // the page opens in a tab of its own, so the game keeps running beside it; a press lost while the game still fits itself to
    // its size is made again
    let config = null;
    for (let tries = 0; tries < 3 && !config; tries++) {
      const point = await buttonPoint(page, 'admin', await sceneButton(page, 'admin', 'System config'));
      const opened = page.context().waitForEvent('page', { timeout: 5_000 }).catch(() => null);
      await page.mouse.click(point.x, point.y);
      config = await opened;
    }
    if (!config) throw new Error('The System config tab did not open');
    const tab = config;
    await tab.waitForURL(/system\.html/);
    await expect(tab.getByRole('heading', { name: 'System config' })).toBeVisible();
    await expect(tab.locator('.status')).toContainText('changed values saved');

    // a value out of bounds is not taken; one inside is listed old to new before it is tried
    const late = tab.locator('input[data-tunable="input.midi.lateMs"]');
    await late.fill('5000');
    await late.dispatchEvent('change');
    await expect(tab.locator('.status')).toContainText('not taken');
    await expect(tab.getByText('Nothing typed.')).toBeVisible();
    await late.fill('84');
    await late.dispatchEvent('change');
    await expect(tab.locator('#to-try')).toContainText('input.midi.lateMs');
    await tab.getByRole('button', { name: 'Try', exact: true }).click();
    await expect(tab.locator('#trial')).toContainText('Trying 1 change live');
    await expect(tab.locator('.status')).toContainText('nothing saved yet');
    await tab.locator('#trial').getByRole('button', { name: 'Save them' }).click();
    await expect(tab.locator('#trial')).toHaveCount(0);

    // read back after a reload; the game beside it is still running
    await tab.reload();
    await expect(tab.locator('.status')).toContainText('1 changed values saved');
    await expect(tab.locator('input[data-tunable="input.midi.lateMs"]')).toHaveValue('84');
    await expect(tab.getByRole('heading', { name: /Every parameter/ })).toBeVisible();
    expectNoErrors(errors);
  });

  test('ft_1_63.AC11 a tried value is asked about after 15 minutes and reverts by itself when nobody answers', async ({ page }) => {
    await page.clock.install();
    await page.goto('/system.html?device=virtual');
    await expect(page.locator('.status')).toContainText('changed values saved');
    const perfect = page.locator('input[data-tunable="tempo.windows.perfectMs"]');
    await perfect.fill('80');
    await perfect.dispatchEvent('change');
    await page.getByRole('button', { name: 'Try', exact: true }).click();
    await expect(page.locator('#trial')).toBeVisible();
    await page.clock.fastForward('15:01');
    const prompt = page.getByRole('alertdialog');
    await expect(prompt).toContainText('Keep the new system config values?');
    await expect(prompt.getByRole('button', { name: /Revert \(\d+\)/ })).toBeVisible();
    await page.clock.fastForward('01:01');
    await expect(prompt).toHaveCount(0);
    await expect(page.locator('#trial')).toHaveCount(0);
    // the tried value is not lost: it is back under To try, and Forget typed shows the code's value again
    await expect(page.locator('.status')).toContainText('Reverted');
    await expect(page.locator('#to-try')).toContainText('tempo.windows.perfectMs');
    await page.getByRole('button', { name: 'Forget typed' }).click();
    await expect(perfect).toHaveValue('60');
  });
});
