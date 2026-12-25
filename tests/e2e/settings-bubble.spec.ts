// Covers ft_1_20.AC28, ft_1_20.AC31.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, lastButton, openBubble, openGame, settingButtons, settingOpen, waitForScene } from './helpers';

/**
 * The preferences of a screen are on the settings bar at the right end of the strip (ft_1_20.AC31, d282, d323): a group's
 * settings open above its button as round options, each press moving one setting to its next value, saved as the value
 * Settings shows, the column left open; a setting with values steps to its next with a second press on its button. The
 * right-click bubble keeps what is done with the music.
 */
const startScene = (page: Page, key: string, data: object = {}) =>
  page.evaluate(({ k, d }) => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start(k, d); }, { k: key, d: data });

const profiles = (page: Page) =>
  page.evaluate(() => {
    const p = window.__game.registry.get('context').profiles;
    return { lines: p.staffSettings.lines as number | string, follow: p.staffSettings.follow as number | string | undefined, bars: p.barNumberSettings.mode as string, stepBars: p.learnSettings.stepBars as number, markers: p.learnSettings.markers as boolean, markersFrom: p.learnSettings.markersFrom as number };
  });

const shoot = async (page: Page, name: string) => {
  const dir = process.env.PREVIEW_DIR;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
};

/** The settings bar's buttons by their names (their tooltips), left to right. */
const barNames = (page: Page, key: string) =>
  page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { settingCells: { item: { label: string } }[] }).settingCells.map((c) => c.item.label), key);

/** Open the bar's group `n` (its place, 0 the leftmost) unless it is open, then press its setting `name` once. */
async function step(page: Page, key: string, n: number, name: string): Promise<void> {
  if ((await settingOpen(page, key)) !== n) await clickButton(page, key, (await settingButtons(page, key))[n]!);
  await expect.poll(() => lastButton(page, key, name), name).toBeGreaterThanOrEqual(0);
  await clickButton(page, key, await lastButton(page, key, name));
}

/** The words of every button of the open bubble (its options' names). */
const bubbleWords = (page: Page, key: string) =>
  page.evaluate((k) => {
    const scene = window.__game.scene.getScene(k) as unknown as { menu: { buttons: { options: { label: string; tooltip?: string } }[] } | null };
    return (scene.menu?.buttons ?? []).flatMap((b) => [b.options.label, b.options.tooltip ?? '']);
  }, key);

test('ft_1_20.AC31 practice keeps its preferences on the settings bar and what is done with the piece in the bubble', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual');
  await startScene(page, 'practice', { chartId: 'little-steps' });
  await waitForScene(page, 'practice');
  expect(await barNames(page, 'practice')).toEqual(['Light the next key', 'Beat', 'Hints', 'Staff']);
  await shoot(page, '1-practice-bar');
  await openBubble(page, 'practice');
  await shoot(page, '2-practice-bubble');
  const words = await bubbleWords(page, 'practice');
  expect(words.some((w) => w.startsWith('Section'))).toBe(true);
  for (const preference of ['Click', 'Note names', 'Fingers', 'Staff', 'Beat dots']) expect(words.some((w) => w.startsWith(preference)), preference).toBe(false);
  await page.keyboard.press('Escape');
  // the hints: a press switches one, the column stays open, and the group is lit while one is on
  await step(page, 'practice', 2, 'Note names [A]');
  await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').hints.noteNames)).toBe(true);
  await expect.poll(() => settingOpen(page, 'practice')).toBe(2);
  await shoot(page, '3-practice-hints-open');
  // the staff's look: each press moves one setting on and leaves the column open
  const before = await profiles(page);
  await step(page, 'practice', 3, 'Lines of music on the screen');
  await expect.poll(async () => (await profiles(page)).lines).not.toBe(before.lines);
  await expect.poll(() => settingOpen(page, 'practice')).toBe(3);
  await shoot(page, '4-practice-staff-open');
  await step(page, 'practice', 3, 'When the music moves on');
  await expect.poll(async () => (await profiles(page)).follow).not.toBe(before.follow);
  // the column opens again a moment after the change: pressing its button before that would close it
  await expect.poll(() => settingOpen(page, 'practice')).toBe(3);
  await step(page, 'practice', 3, 'Bar numbers');
  await expect.poll(async () => (await profiles(page)).bars).not.toBe(before.bars);
  // a group's button pressed again closes it
  await clickButton(page, 'practice', (await settingButtons(page, 'practice'))[3]!);
  await expect.poll(() => settingOpen(page, 'practice')).toBeNull();
  await shoot(page, '5-practice-hints-lit');
  expectNoErrors(errors);
});

test('ft_1_20.AC28 learning keeps how a piece is learned on the settings bar, each press moving a setting on', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await startScene(page, 'practice', { chartId: 'little-steps', learn: true });
  await waitForScene(page, 'practice');
  expect((await barNames(page, 'practice'))[0]).toBe('Learning');
  const before = await profiles(page);
  await step(page, 'practice', 0, 'New bars in learning');
  await shoot(page, '6-learn-group-open');
  await expect.poll(async () => (await profiles(page)).stepBars).not.toBe(before.stepBars);
  await step(page, 'practice', 0, 'Rings over missed notes');
  await expect.poll(async () => JSON.stringify([(await profiles(page)).markers, (await profiles(page)).markersFrom])).not.toBe(JSON.stringify([before.markers, before.markersFrom]));
  expect(await settingOpen(page, 'practice')).toBe(0);
  expectNoErrors(errors);
});

test('ft_1_20.AC31 a setting with values opens them above its button, and a second press on it steps to the next', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual');
  await startScene(page, 'editor', {});
  await waitForScene(page, 'editor');
  const follow = () => page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { followOn: boolean }).followOn);
  const names = await barNames(page, 'editor');
  const at = names.findIndex((n) => n.startsWith('Cursor'));
  expect(at, names.join(', ')).toBeGreaterThanOrEqual(0);
  const was = await follow();
  await clickButton(page, 'editor', (await settingButtons(page, 'editor'))[at]!);
  await expect.poll(() => settingOpen(page, 'editor')).toBe(at);
  await shoot(page, '7-editor-setting-open');
  // the first press only opens: nothing changed yet
  expect(await follow()).toBe(was);
  await clickButton(page, 'editor', (await settingButtons(page, 'editor'))[at]!);
  await expect.poll(follow).toBe(!was);
  await expect.poll(() => settingOpen(page, 'editor')).toBe(at);
  await clickButton(page, 'editor', (await settingButtons(page, 'editor'))[at]!);
  await expect.poll(follow).toBe(was);
  expectNoErrors(errors);
});
