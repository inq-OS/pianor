// Covers ft_1_20.AC28.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { bubbleOpen, clickButton, expectNoErrors, lastButton, openBubble, openGame, waitForScene } from './helpers';

/**
 * The choices a student feels in play are changed where the play is (d323, d324): the staff's look in the practice bubble's
 * Staff group and how a piece is learned in the learning bubble's group; a press moves one setting to its next value, writes
 * the value Settings shows and leaves the ring open.
 */
const startScene = (page: Page, key: string, data: object = {}) =>
  page.evaluate(({ k, d }) => (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start(k, d), { k: key, d: data });

const profiles = (page: Page) =>
  page.evaluate(() => {
    const p = window.__game.registry.get('context').profiles;
    return { lines: p.staffSettings.lines as number | string, follow: p.staffSettings.follow as number | string | undefined, bars: p.barNumberSettings.mode as string, stepBars: p.learnSettings.stepBars as number, markers: p.learnSettings.markers as boolean, markersFrom: p.learnSettings.markersFrom as number };
  });

const shoot = async (page: Page, name: string) => {
  const dir = process.env.PREVIEW_DIR;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
};

/** Press the group on the open bubble, then press its setting `name` once. */
async function step(page: Page, group: string, name: string): Promise<void> {
  if (await lastButton(page, 'practice', name) < 0) await clickButton(page, 'practice', await lastButton(page, 'practice', group));
  await expect.poll(() => lastButton(page, 'practice', name), name).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'practice', await lastButton(page, 'practice', name));
}

test('ft_1_20.AC28 the practice bubble is one ring: its Staff group moves a setting on with each press and stays open', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual');
  await startScene(page, 'practice', { chartId: 'little-steps' });
  await waitForScene(page, 'practice');
  await openBubble(page, 'practice');
  await shoot(page, 'practice-ring');
  // no second page: no More in the ring (the strip's More is the only one)
  const before = await profiles(page);
  await step(page, 'Staff', 'Lines of music on the screen');
  await shoot(page, 'practice-staff-open');
  await expect.poll(async () => (await profiles(page)).lines).not.toBe(before.lines);
  // the ring is open again on the same group, each setting after a press showing its new value
  await expect.poll(() => bubbleOpen(page, 'practice')).toBe(true);
  await step(page, 'Staff', 'When the music moves on');
  await expect.poll(async () => (await profiles(page)).follow).not.toBe(before.follow);
  await step(page, 'Staff', 'Bar numbers');
  await expect.poll(async () => (await profiles(page)).bars).not.toBe(before.bars);
  expectNoErrors(errors);
});

test('ft_1_20.AC28 the learning bubble holds how a piece is learned in one group, each press moving a setting on', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await startScene(page, 'practice', { chartId: 'little-steps', learn: true });
  await waitForScene(page, 'practice');
  await openBubble(page, 'practice');
  await shoot(page, 'learn-ring');
  const before = await profiles(page);
  await step(page, 'Learning', 'New bars in learning');
  await shoot(page, 'learn-group-open');
  await expect.poll(async () => (await profiles(page)).stepBars).not.toBe(before.stepBars);
  await step(page, 'Learning', 'Rings over missed notes');
  await expect.poll(async () => JSON.stringify([(await profiles(page)).markers, (await profiles(page)).markersFrom])).not.toBe(JSON.stringify([before.markers, before.markersFrom]));
  expect(await bubbleOpen(page, 'practice')).toBe(true);
  expectNoErrors(errors);
});
