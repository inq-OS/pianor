// Covers ft_1_19.AC15: from the menu the student gets to the lighthouse's foot, walks round it and looks up it to the lamp.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { buttonPoint, clickButton, expectNoErrors, letGameRun, openGame, pressInPanel, sceneButton, waitForScene } from './helpers';

interface Foot { deep: boolean; panning: boolean; tall: { picture: { y: number } } | null }
const footOf = (page: Page, key: string) => page.evaluate((k) => {
  const { deep, panning, tall } = window.__game.scene.getScene(k) as unknown as Foot;
  return { up: deep, gliding: panning, y: tall?.picture.y ?? null };
}, key);
const press = async (page: Page, scene: string, name: string) => clickButton(page, scene, await sceneButton(page, scene, name));
/** Presses the wall beside what stands before its middle (the doors, the anchor). */
const lookUp = async (page: Page, scene: string) => {
  const { x, y } = await buttonPoint(page, scene, await sceneButton(page, scene, 'Look up'));
  await page.mouse.click(x * 1.6, y);
};
const go = async (page: Page, from: string, way: string, to: string) => {
  await press(page, from, way);
  await waitForScene(page, to);
  await letGameRun(page, 3, 50);
};

test('ft_1_19.AC15 from the plaza the student comes to the foot of the lighthouse, looks up to the lamp and back down, and walks round to the iron doors', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&sky=day');
  await page.evaluate(() => {
    window.__game.scene.stop('menu');
    window.__game.scene.start('keriMap');
  });
  await waitForScene(page, 'keriMap');
  await letGameRun(page, 3, 50);
  await go(page, 'keriMap', 'Village plaza', 'plaza');
  await go(page, 'plaza', 'Foot of the lighthouse', 'lighthouse-back');
  await expect.poll(async () => sceneButton(page, 'lighthouse-back', 'Look up'), { timeout: 30_000 }).toBeGreaterThanOrEqual(0);

  await go(page, 'lighthouse-back', 'Round the lighthouse', 'lighthouse-foot');
  await expect.poll(async () => sceneButton(page, 'lighthouse-foot', 'Look up'), { timeout: 30_000 }).toBeGreaterThanOrEqual(0);
  expect(await footOf(page, 'lighthouse-foot')).toEqual({ up: false, gliding: false, y: 0 });
  await lookUp(page, 'lighthouse-foot');
  // nothing is chosen with the keys while it glides
  await expect.poll(async () => (await footOf(page, 'lighthouse-foot')).gliding).toBe(true);
  expect(await page.evaluate(() => (window.__game.scene.getScene('lighthouse-foot') as unknown as { focusables(): unknown[] }).focusables().length)).toBe(0);
  // on its way the view lies between the foot and the top
  await expect.poll(async () => (await footOf(page, 'lighthouse-foot')).y).toBeGreaterThan(20);
  await expect.poll(async () => footOf(page, 'lighthouse-foot'), { timeout: 15_000 }).toEqual({ up: true, gliding: false, y: 0 });
  // up there the way back down shows its arrow for a moment, and the ways round the tower are out of sight
  expect(await page.evaluate(() => (window.__game.scene.getScene('lighthouse-foot') as unknown as { shownArrows: string[] }).shownArrows)).toEqual(['look-down']);
  expect(await sceneButton(page, 'lighthouse-foot', 'Round the lighthouse')).toBe(-1);
  await press(page, 'lighthouse-foot', 'Look back down');
  await expect.poll(async () => footOf(page, 'lighthouse-foot'), { timeout: 15_000 }).toEqual({ up: false, gliding: false, y: 0 });
  await go(page, 'lighthouse-foot', 'Round the lighthouse', 'lighthouse-back');
  await go(page, 'lighthouse-back', 'Village plaza', 'plaza');
  expectNoErrors(errors);
});

test('ft_1_19.AC15 Esc at the top looks back down before it leaves for the map', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&sky=day');
  await page.evaluate(() => {
    window.__game.scene.stop('menu');
    window.__game.scene.start('lighthouse-foot');
  });
  await waitForScene(page, 'lighthouse-foot');
  await expect.poll(async () => sceneButton(page, 'lighthouse-foot', 'Look up'), { timeout: 30_000 }).toBeGreaterThanOrEqual(0);
  await lookUp(page, 'lighthouse-foot');
  await expect.poll(async () => (await footOf(page, 'lighthouse-foot')).up, { timeout: 15_000 }).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(async () => footOf(page, 'lighthouse-foot'), { timeout: 15_000 }).toEqual({ up: false, gliding: false, y: 0 });
  // a scene drawn again on the way (its world was read, a window resized) stands where the view was going
  await lookUp(page, 'lighthouse-foot');
  await expect.poll(async () => (await footOf(page, 'lighthouse-foot')).gliding).toBe(true);
  await page.evaluate(() => (window.__game.scene.getScene('lighthouse-foot') as unknown as { redraw(): void }).redraw());
  expect(await footOf(page, 'lighthouse-foot')).toEqual({ up: true, gliding: false, y: 0 });
  await page.keyboard.press('Escape');
  await expect.poll(async () => footOf(page, 'lighthouse-foot'), { timeout: 15_000 }).toEqual({ up: false, gliding: false, y: 0 });
  await page.keyboard.press('Escape');
  await waitForScene(page, 'keriMap');
  expectNoErrors(errors);
});

test('ft_1_19.AC15 the phrase book opened up at the lamp stays seen when the place is drawn again, and does not open while the view glides', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&sky=day');
  const foot = 'lighthouse-foot';
  await page.evaluate(async (key) => {
    const { profiles } = window.__game.registry.get('context');
    await profiles.saveLearnProgress('twinkle-twinkle', { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z' });
    window.__game.scene.stop('menu');
    window.__game.scene.start(key);
  }, foot);
  await waitForScene(page, foot);
  await expect.poll(async () => sceneButton(page, foot, 'Look up'), { timeout: 30_000 }).toBeGreaterThanOrEqual(0);
  const openBook = () => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { openPhraseBook(): boolean }).openPhraseBook(), foot);
  /** How many things of the book are drawn over the place. */
  const drawn = () => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { talkLayer: { list: unknown[] } | null }).talkLayer?.list.length ?? 0, foot);

  await lookUp(page, foot);
  await expect.poll(async () => (await footOf(page, foot)).gliding).toBe(true);
  expect(await openBook()).toBe(false);
  await expect.poll(async () => footOf(page, foot), { timeout: 15_000 }).toEqual({ up: true, gliding: false, y: 0 });

  await pressInPanel(page, foot, 'Backpack', 'Phrase book');
  await expect.poll(drawn).toBeGreaterThan(0);
  const before = await drawn();
  await page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { redraw(): void }).redraw(), foot);
  expect(await drawn()).toBe(before);
  // Back closes the book first, and only then looks back down
  await page.keyboard.press('Escape');
  await expect.poll(drawn).toBe(0);
  expect((await footOf(page, foot)).up).toBe(true);
  expectNoErrors(errors);
});
