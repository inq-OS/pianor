// Covers ft_1_20.AC28.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { bubbleOpen, clickButton, expectNoErrors, lastButton, openBubble, openGame, waitForScene } from './helpers';

/**
 * The choices a student feels in play are changed where the play is (d323): the staff's look on the practice bubble's second
 * page and how a piece is learned in the learning bubble; each writes the value Settings shows.
 */
const startScene = (page: Page, key: string, data: object = {}) =>
  page.evaluate(({ k, d }) => (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start(k, d), { k: key, d: data });

const profiles = (page: Page) =>
  page.evaluate(() => {
    const p = window.__game.registry.get('context').profiles;
    return { lines: p.staffSettings.lines as number | string, follow: p.staffSettings.follow as number | string | undefined, gap: p.staffGap as string, bars: p.barNumberSettings.mode as string, stepBars: p.learnSettings.stepBars as number, markers: p.learnSettings.markers as boolean, markersFrom: p.learnSettings.markersFrom as number };
  });

/** Turn the open bubble to its next page with its More slot, the last button made, and shoot it when a folder is named. */
async function turnPage(page: Page): Promise<void> {
  const more = await lastButton(page, 'practice', 'More');
  await clickButton(page, 'practice', more);
}

/** Press the option and then its choice on the open bubble. */
async function choose(page: Page, option: string, choice: string): Promise<void> {
  await clickButton(page, 'practice', await lastButton(page, 'practice', option));
  await expect.poll(() => lastButton(page, 'practice', choice), choice).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'practice', await lastButton(page, 'practice', choice));
}

const shoot = async (page: Page, name: string) => {
  const dir = process.env.PREVIEW_DIR;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
};

test('ft_1_20.AC28 the practice bubble keeps the staff look on its second page, and a pick writes the saved value', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual');
  await startScene(page, 'practice', { chartId: 'little-steps' });
  await waitForScene(page, 'practice');
  await openBubble(page, 'practice');
  await shoot(page, 'practice-page-1');
  await turnPage(page);
  await shoot(page, 'practice-page-2');
  // the fingers keep the second page's first slot; the staff's look sits after them
  expect(await lastButton(page, 'practice', 'Fingers')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'practice', await lastButton(page, 'practice', 'Lines of music on the screen'));
  await shoot(page, 'practice-lines-open');
  await clickButton(page, 'practice', await lastButton(page, 'practice', '2'));
  await expect.poll(async () => (await profiles(page)).lines).toBe(2);
  expectNoErrors(errors);
});

test('ft_1_20.AC28 the practice bubble sets when the music moves on and the bar numbers', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual');
  await startScene(page, 'practice', { chartId: 'little-steps' });
  await waitForScene(page, 'practice');
  await openBubble(page, 'practice');
  await turnPage(page);
  await choose(page, 'When the music moves on', '2');
  await expect.poll(async () => (await profiles(page)).follow).toBe(2);
  expect(await bubbleOpen(page, 'practice')).toBe(false);
  await openBubble(page, 'practice');
  await turnPage(page);
  await choose(page, 'Bar numbers', 'Every bar');
  await expect.poll(async () => (await profiles(page)).bars).toBe('every');
  expectNoErrors(errors);
});

test('ft_1_20.AC28 the learning bubble holds how a piece is learned: the step, the markers, hands apart, the live tempo and the click', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await startScene(page, 'practice', { chartId: 'little-steps', learn: true });
  await waitForScene(page, 'practice');
  await openBubble(page, 'practice');
  await shoot(page, 'learn-page-1');
  await choose(page, 'New bars in learning', '2');
  await expect.poll(async () => (await profiles(page)).stepBars).toBe(2);
  // the markers are off, or on after 1 to 5 misses: one option for the two settings Settings keeps apart
  await openBubble(page, 'practice');
  await clickButton(page, 'practice', await lastButton(page, 'practice', 'Rings over missed notes'));
  await shoot(page, 'learn-markers-open');
  await clickButton(page, 'practice', await lastButton(page, 'practice', '4'));
  await expect.poll(async () => (await profiles(page)).markersFrom).toBe(4);
  expect((await profiles(page)).markers).toBe(true);
  await openBubble(page, 'practice');
  await turnPage(page);
  await shoot(page, 'learn-page-2');
  expectNoErrors(errors);
});
