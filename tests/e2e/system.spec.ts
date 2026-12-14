// Covers ft_1_62.AC7.
import { expect, test } from './fixtures';
import { buttonPoint, expectNoErrors, openAdminPage, openGame, sceneButton } from './helpers';

/** The System config page (ft_1_62) with the simulated EZ-220: the page and its record, never the real keyboard's values. */

test.describe('the System config page (ft_1_62)', () => {
  test('ft_1_62.AC7 the admin opens System config from the admin menu, saves a value after seeing it old to new, and the game starts with it', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openAdminPage(page);
    await expect.poll(() => sceneButton(page, 'admin', 'System config')).toBeGreaterThanOrEqual(0);
    // the page leaves the game: a plain click; a press lost while the page still fits the game to its size is made again
    for (let tries = 0; tries < 3 && !page.url().includes('system.html'); tries++) {
      const point = await buttonPoint(page, 'admin', await sceneButton(page, 'admin', 'System config'));
      await page.mouse.click(point.x, point.y);
      await page.waitForURL(/system\.html/, { timeout: 5_000 }).catch(() => undefined);
    }
    await page.waitForURL(/system\.html/);
    await expect(page.getByRole('heading', { name: 'System config' })).toBeVisible();
    await expect(page.locator('.status')).toContainText('changed values saved');
    expectNoErrors(errors);

    // a value out of bounds is not taken; one inside is listed old to new before Save
    const late = page.locator('input[data-tunable="input.midi.lateMs"]');
    await late.fill('5000');
    await late.dispatchEvent('change');
    await expect(page.locator('.status')).toContainText('not taken');
    await expect(page.getByText('Nothing typed.')).toBeVisible();
    await late.fill('84');
    await late.dispatchEvent('change');
    const toSave = page.locator('section').first().locator('table').last();
    await expect(toSave).toContainText('input.midi.lateMs');
    await expect(toSave).toContainText('84');
    await page.getByRole('button', { name: 'Save', exact: true }).first().click();
    await expect(page.locator('.status')).toContainText('Saved 1 changed values');

    // the game starts with the record there, and the page reads it back
    const again = await openGame(page);
    expectNoErrors(again);
    await page.goto('/system.html?device=virtual');
    await expect(page.locator('.status')).toContainText('1 changed values saved');
    await expect(page.locator('input[data-tunable="input.midi.lateMs"]')).toHaveValue('84');
    // the parameter sweep is on the page
    await expect(page.getByRole('heading', { name: /Every parameter/ })).toBeVisible();
  });
});
