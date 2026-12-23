// Covers ft_1_24.AC10: characters walk inside a scene: one strolls to another place, waits while the pointer is on it, is
// spoken to where it stands and goes on after; with reduced motion everybody stays.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { buttonPoint, clickButton, expectNoErrors, letGameRun, openGame, sceneButton, waitForScene, type PageErrors } from './helpers';

interface Stance { x: number; y: number; walking: boolean }
interface Scene { stanceOf(id: string): Stance | null; talkState: unknown; walkers: { tick(ms: number): void }; warm: Set<string> }

const him = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('plaza') as unknown as Scene).stanceOf('fisherman')!);

/** The plaza with the fisherman on it (`?actors=1`). */
async function openPlaza(page: Page, more = ''): Promise<PageErrors> {
  const errors = await openGame(page, `?actors=1${more}`);
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('plaza'); });
  await waitForScene(page, 'plaza');
  await page.waitForFunction(() => (window.__game.scene.getScene('plaza') as unknown as Scene).stanceOf('fisherman') !== null);
  return errors;
}

test('ft_1_24.AC10 a character strolls to another place, waits for the pointer, talks where it stands and goes on', async ({ page }) => {
  const errors = await openPlaza(page);
  const home = await him(page);
  expect(home).toMatchObject({ x: 400, y: 296, walking: false });
  await page.waitForFunction(() => (window.__game.scene.getScene('plaza') as unknown as Scene).warm.has('fisherman'));
  // his rest passes at once
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('plaza') as unknown as Scene;
    for (let t = 0; t < 120_000 && !scene.stanceOf('fisherman')!.walking; t += 50) scene.walkers.tick(50);
  });
  await expect.poll(async () => { const at = await him(page); return at.walking && Math.hypot(at.x - home.x, at.y - home.y) > 8; }).toBe(true);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/stroll.png` });
  // the press area goes with him, and he waits while the pointer is on it
  const button = await sceneButton(page, 'plaza', '???');
  const at = await buttonPoint(page, 'plaza', button);
  await page.mouse.move(at.x, at.y);
  await letGameRun(page, 3, 100);
  const waits = await him(page);
  expect(waits.walking).toBe(true);
  await letGameRun(page, 10, 500);
  expect(await him(page)).toEqual(waits);
  await clickButton(page, 'plaza', button);
  const talking = () => page.evaluate(() => (window.__game.scene.getScene('plaza') as unknown as Scene).talkState !== null);
  await expect.poll(talking).toBe(true);
  await page.mouse.move(5, at.y);
  await letGameRun(page, 10, 500);
  expect(await him(page)).toEqual(waits);
  await page.keyboard.press('Escape');
  await expect.poll(talking).toBe(false);
  await expect.poll(async () => (await him(page)).walking, { timeout: 30_000 }).toBe(false);
  expect((await him(page)).x).not.toBe(home.x);
  expectNoErrors(errors);
});

test('ft_1_24.AC10 with reduced motion a character stays on its place', async ({ page }) => {
  const errors = await openPlaza(page, '&motion=still');
  await letGameRun(page, 10, 1000);
  expect(await page.evaluate(() => (window.__game.scene.getScene('plaza') as unknown as Scene).warm.size)).toBe(0);
  expect(await him(page)).toMatchObject({ x: 400, y: 296, walking: false });
  expectNoErrors(errors);
});
