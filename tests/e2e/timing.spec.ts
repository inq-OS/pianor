// Covers ft_Y_27.AC1, ft_Y_27.AC2, ft_Y_27.AC3, ft_Y_27.AC7.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, buttonPoint, expectNoErrors, openAdminPage, openGame, openPiece, playWithVirtualPiano, sceneButton, toScoreScreen } from './helpers';

/** The timing lab (ft_Y_27) with the simulated EZ-220: what it proves is that the page and the log work, never the real delays. */

interface TimingWindow {
  __timing: { device: { press(midi: number, velocity?: number): void; release(midi: number): void }; metronome: { state: string; fit: { bpm: number } | null } };
}

const press = (page: Page, midi: number) => page.evaluate((m) => {
  const { device } = (window as unknown as TimingWindow).__timing;
  device.press(m, 80);
  device.release(m);
}, midi);

test.describe('the timing lab (ft_Y_27)', () => {
  test('ft_Y_27.AC7 the admin opens the timing lab from the admin menu', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openAdminPage(page);
    await expect.poll(() => sceneButton(page, 'admin', 'Timing lab')).toBeGreaterThanOrEqual(0);
    // the page leaves the game: a plain click, with no wait for the game's next frames; a press lost while the page still
    // fits the game to its size is made again
    for (let tries = 0; tries < 3 && !page.url().includes('timing.html'); tries++) {
      const point = await buttonPoint(page, 'admin', await sceneButton(page, 'admin', 'Timing lab'));
      await page.mouse.click(point.x, point.y);
      await page.waitForURL(/timing\.html/, { timeout: 5_000 }).catch(() => undefined);
    }
    await page.waitForURL(/timing\.html/);
    await expect(page.getByRole('heading', { name: 'Timing lab' })).toBeVisible();
    expectNoErrors(errors);
  });

  test('ft_Y_27.AC1 ft_Y_27.AC2 ft_Y_27.AC9 ft_Y_27.AC10 with the log on, a piece played is saved as a session and comes out in the CSV', async ({ page }) => {
    await page.goto('/timing.html?device=virtual');
    await expect(page.locator('#log-sessions')).toHaveText('No sessions saved.');
    await page.locator('#log-on').check();
    await expect.poll(() => page.evaluate(async () => (window as unknown as { __timing: { store(): { logOn(): Promise<boolean> } | null } }).__timing.store()?.logOn())).toBe(true);

    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await playWithVirtualPiano(page, LITTLE_STEPS);
    await toScoreScreen(page);
    expectNoErrors(errors);

    await page.goto('/timing.html?device=virtual');
    const row = page.locator('#log-sessions tr').nth(1);
    await expect(row).toContainText('wait:little-steps');
    await expect(row.locator('td').nth(1)).toHaveText(String(LITTLE_STEPS.length));
    // ft_Y_27.AC9: the pass's review, every note right
    await expect(row.locator('td').nth(2)).toHaveText(`${LITTLE_STEPS.length} / 0 / 0`);
    await expect(page.locator('#log-review details').first()).toContainText('0 marked wrong or missed');
    await expect(page.locator('#log-spots')).toContainText('No note was marked in more than one pass');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download CSV' }).click();
    const csv = await (await download).createReadStream().then(async (stream) => {
      let text = '';
      for await (const chunk of stream) text += String(chunk);
      return text;
    });
    expect(csv).toContain('session 1 "wait:little-steps"');
    // ft_Y_27.AC10: the session says what it was played in
    expect(csv).toMatch(/# session 1 context: version=[^;]+; keyboard=[^;]+; midiLateMs=\d+; click=computer; screen=practice; piece=little-steps; mode=wait/);
    expect(csv.split('\n').filter((l) => l.startsWith('1,correct,')).length).toBe(LITTLE_STEPS.length);
  });

  test('ft_Y_27.AC3 taps lock a beat, the keys nudge the game\'s click, and an agreeing check is saved', async ({ page }) => {
    await page.goto('/timing.html?device=virtual');
    await page.getByRole('button', { name: 'Tap along' }).click();
    for (let i = 0; i < 10; i++) {
      await press(page, 64);
      await page.waitForTimeout(500);
    }
    await expect.poll(() => page.evaluate(() => (window as unknown as TimingWindow).__timing.metronome.state), { timeout: 5_000 }).toBe('locked');
    await expect(page.locator('#metronome-beat')).toContainText('BPM');
    await press(page, 59); // earlier by 2 ms
    await press(page, 48); // earlier by 2 ms (an octave below middle C)
    await press(page, 47); // earlier by 10 ms
    await expect(page.locator('#metronome-value')).toHaveText('-14 ms');
    await press(page, 60); // in sync: the check starts somewhere else
    await expect(page.locator('#metronome-phase')).toContainText('Check');
    await page.locator('#metronome-slider').fill('-10');
    await press(page, 60);
    await expect(page.locator('#metronome-result')).toContainText('they agree within 4 ms');
    await expect(page.locator('#proposal')).toContainText('Proposed offset for Tempo mode: 12.0 ms (from the metronome match). Not applied');
  });
});
