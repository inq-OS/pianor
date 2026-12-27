// Covers ft_0_05.AC5: the palettes of the played notes, from the strip and from the settings, on the staff and in the help.
import { type Page } from '@playwright/test';
import { NOTE_COLOURS, NOTE_PALETTES } from '../../src/core/layout/noteColours';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, lastButton, LITTLE_STEPS, openGame, openPiece, playWithKeys, sceneButton, settingButtons, settingOpen, waitForScene } from './helpers';

const palette = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.notePalette as string);
const colour = (page: Page, note: number) => page.evaluate((n) => window.__game.scene.getScene('practice').playSession.staffView?.noteColourOf(n) ?? null, note);
const shoot = async (page: Page, name: string) => {
  const dir = process.env.PREVIEW_DIR;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
};
const STAFF = 3; // the staff's group, the last of practice's settings bar

test('ft_0_05.AC5 the staff group steps the palette while a piece is played: the notes played change colour at once, and the help names the new ones', async ({ page }) => {
  const errors = await openGame(page);
  await openPiece(page, 'Little Steps');
  await playWithKeys(page, [65, 60, ...LITTLE_STEPS.slice(1, 4)]); // a wrong key first: the first note is right only after it
  await playWithKeys(page, [71]); // and a wrong key stands now
  await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').playSession.wrongKey?.midi ?? null)).toBe(71);
  for (const now of [...NOTE_PALETTES, 'standard'] as const) {
    await expect.poll(() => palette(page)).toBe(now);
    await expect.poll(() => colour(page, 0)).toBe(NOTE_COLOURS[now].retried);
    expect(await colour(page, 1)).toBe(NOTE_COLOURS[now].right);
    if ((await settingOpen(page, 'practice')) !== STAFF) await clickButton(page, 'practice', (await settingButtons(page, 'practice'))[STAFF]!);
    await expect.poll(() => lastButton(page, 'practice', 'Colors of played notes')).toBeGreaterThanOrEqual(0);
    await shoot(page, `strip-${now}`);
    await clickButton(page, 'practice', await lastButton(page, 'practice', 'Colors of played notes'));
    await expect.poll(() => palette(page)).not.toBe(now);
    await expect.poll(() => settingOpen(page, 'practice')).toBe(STAFF);
  }
  // one step past the standard one: red and green look alike
  await page.keyboard.press('Escape');
  await expect.poll(() => settingOpen(page, 'practice')).toBeNull();
  await page.keyboard.press('F1');
  const says = () => page.evaluate(() => (window.__game.scene.getScene('help') as unknown as { showing: { says: string[] } | null } | null)?.showing?.says.join(' ') ?? '');
  await expect.poll(says).toContain('Teal: right. Light blue: right after a wrong key. Dark red: a wrong key.');
  expectNoErrors(errors);
});

test('ft_0_05.AC5 the settings book steps the palette, and it is saved with the player', async ({ page }) => {
  const errors = await openGame(page);
  await page.evaluate(() => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start('settings', { page: 2 }); });
  await waitForScene(page, 'settings');
  await shoot(page, 'settings-standard');
  await clickButton(page, 'settings', await sceneButton(page, 'settings', 'Green and red'));
  await expect.poll(() => palette(page)).toBe('redGreen');
  await clickButton(page, 'settings', await sceneButton(page, 'settings', 'If red and green look alike'));
  await expect.poll(() => palette(page)).toBe('blueYellow');
  await shoot(page, 'settings-blueYellow');
  expect(await page.evaluate(() => (window.__game.registry.get('context').profiles.profile.settings as { noteColours?: string }).noteColours)).toBe('blueYellow');
  expectNoErrors(errors);
});
