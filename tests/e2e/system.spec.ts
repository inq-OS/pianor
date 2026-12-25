// Covers ft_1_14.AC12, ft_1_63.AC7, ft_1_63.AC11, ft_1_63.AC13, ft_1_63.AC15.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { buttonPoint, expectNoErrors, openAdminPage, openGame, sceneButton } from './helpers';

/** The System config page (ft_1_63) with the simulated EZ-220: the page, its trial and its record, never the real keyboard's values. */

/** Opens a group of values by its summary. */
const openGroup = (page: Page, group: string) => page.locator(`details[data-group="${group}"] > summary`).click();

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
    await openGroup(tab, 'input');
    const late = tab.locator('input[data-tunable="input.midi.lateMs"]');
    await late.fill('5000');
    await late.dispatchEvent('change');
    await expect(tab.locator('.status')).toContainText('Not taken');
    await expect(late).toHaveValue('5000');
    await expect(tab.locator('tr.refused')).toContainText('outside -200 to 400');
    await expect(tab.getByText('Nothing typed.')).toBeInViewport();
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

  test('ft_1_14.AC12 the real weather is asked for only once a grown-up switches it on, and then the island has it', async ({ page }) => {
    // a synthetic answer: a dry storm on the day the game opens
    let asked = 0, place = '';
    const hours = Array.from({ length: 24 }, (_, hour) => `1998-07-06T${String(hour).padStart(2, '0')}:00`), all = (value: number) => hours.map(() => value);
    await page.route('https://api.open-meteo.com/**', (route) => {
      asked += 1;
      place = new URL(route.request().url()).searchParams.get('latitude')!;
      return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { hourly_units: { wind_speed_10m: 'm/s', precipitation: 'mm' }, hourly: { time: hours, wind_speed_10m: all(16), precipitation: all(0), temperature_2m: all(15) } } });
    });
    const wind = () => page.evaluate(() => (window.__game.scene.getScene('profiles') as unknown as { look: { wind: number } }).look.wind);
    const errors = await openGame(page, '?device=virtual&now=1998-07-06T09:00:00Z&wind=day&weather=day', 'en', 'profiles');
    expect(await wind()).toBeLessThan(3);
    expect(asked).toBe(0);
    await page.goto('/system.html?device=virtual');
    await openGroup(page, 'island');
    const online = page.locator('input[data-tunable="island.weather.source"]');
    await online.fill('2');
    await online.dispatchEvent('change');
    const latitude = page.locator('input[data-tunable="island.weather.latitude"]');
    await latitude.fill('48.2');
    await latitude.dispatchEvent('change');
    await page.getByRole('button', { name: 'Try', exact: true }).click();
    await page.locator('#trial').getByRole('button', { name: 'Save them' }).click();
    await expect(page.locator('#trial')).toHaveCount(0);
    await openGame(page, '?device=virtual&now=1998-07-06T09:00:00Z&wind=day&weather=day', 'en', 'profiles');
    expect(await wind()).toBe(3);
    expect(asked).toBe(1);
    expect(place).toBe('48.2');
    expectNoErrors(errors);
  });

  test('ft_1_63.AC11 a tried value is asked about after 15 minutes and reverts by itself when nobody answers', async ({ page }) => {
    await page.clock.install();
    await page.goto('/system.html?device=virtual');
    await expect(page.locator('.status')).toContainText('changed values saved');
    await openGroup(page, 'tempo');
    const perfect = page.locator('input[data-tunable="tempo.windows.perfectMs"]');
    // straight from typing to a press as slow as a hand's
    await perfect.fill('80');
    await page.getByRole('button', { name: 'Try', exact: true }).click({ delay: 80 });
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

  test('ft_1_63.AC15 the filter finds a value by a word, Tab goes on to the next one, and values out of order cannot be tried', async ({ page }) => {
    await page.goto('/system.html?device=virtual');
    await expect(page.locator('.status')).toContainText('changed values saved');
    await expect(page.locator('input[data-tunable]').first()).toBeHidden();
    await page.locator('#value-filter').fill('twice press');
    const double = page.locator('input[data-tunable="input.press.doubleMs"]');
    await expect(double).toBeVisible();
    await expect(page.locator('input[data-tunable]')).toHaveCount(1);
    await page.locator('#value-filter').fill('input.press');
    await double.fill('20');
    await double.press('Tab');
    await expect(page.locator('#to-try')).toContainText('input.press.doubleMs');
    await expect(page.locator('input[data-tunable="input.press.bounceMs"]')).toBeFocused();
    // typing on replaces the value
    await page.keyboard.type('24');
    await expect(page.locator('input[data-tunable="input.press.bounceMs"]')).toHaveValue('24');
    // a press sent twice must be told later than a bounce
    await page.keyboard.press('Tab');
    await expect(page.getByText('Not in order')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try', exact: true })).toBeDisabled();
    await double.fill('90');
    await double.press('Enter');
    await expect(page.getByRole('button', { name: 'Try', exact: true })).toBeEnabled();
    await double.press('Control+Enter');
    await expect(page.locator('#trial')).toContainText('Trying 2 changes live');
    await page.locator('#value-filter').fill('');
    await page.locator('#only-changed').check();
    await expect(page.locator('input[data-tunable]')).toHaveCount(2);
  });

  test('ft_1_63.AC13 one press tries the delay the timing lab measured', async ({ page }) => {
    await page.goto('/system.html?device=virtual');
    await expect(page.locator('.status')).toContainText('changed values saved');
    // a result as the timing lab keeps it
    await page.evaluate((record) => new Promise<void>((done, failed) => {
      const opened = indexedDB.open('pianor', 1);
      opened.onerror = () => failed(new Error('the save store did not open'));
      opened.onsuccess = () => {
        const write = opened.result.transaction('kv', 'readwrite');
        write.objectStore('kv').put(record, 'pianor-admin/timing-runs');
        write.oncomplete = () => {
          opened.result.close();
          done();
        };
      };
    }), JSON.stringify({ schemaVersion: 1, runs: [{ kind: 'metronome', valueMs: 83.6, spreadMs: 4, found: 10, tried: 10, at: 1 }] }));
    await page.reload();
    await expect(page.locator('.status')).toContainText('changed values saved');
    await openGroup(page, 'input');
    await page.getByRole('button', { name: 'Try 84 ms' }).click();
    await expect(page.locator('#trial')).toContainText('input.midi.lateMs');
    await expect(page.locator('.status')).toContainText('0 → 84 ms live; nothing saved yet');
    await expect(page.locator('input[data-tunable="input.midi.lateMs"]')).toHaveValue('84');
    await expect(page.getByRole('button', { name: 'Try 84 ms' })).toHaveCount(0);
  });
});
