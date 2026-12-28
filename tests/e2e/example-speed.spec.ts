// Covers ft_1_20.AC34: one speed of examples for every character and trainer, kept with the player.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { buttonPoint, expectNoErrors, openFromStand, openGame, playWithVirtualPiano, waitForScene } from './helpers';

const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const speed = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.exampleSpeed as number);
const speedButton = (page: Page, key: string) => page.evaluate((k) => {
  const scene = window.__game.scene.getScene(k) as unknown as { buttons: unknown[]; slides: Map<string, { button: unknown }> };
  return scene.buttons.indexOf(scene.slides.get('exampleSpeed')?.button);
}, key);
/** How long what sounds now takes, from its first note to its end (ms); null in silence. */
const lengthOf = (page: Page, key: string) => page.evaluate((k) => {
  const scene = window.__game.scene.getScene(k) as unknown as Record<string, { player?: { isPlaying: boolean; lengthMs: number } } | null>;
  const player = (scene.listenAlong ?? scene.exchange ?? scene.trainer)?.player;
  return player?.isPlaying ? player.lengthMs : null;
}, key);
const wheelUp = async (page: Page, key: string, turns: number) => {
  const at = await buttonPoint(page, key, await speedButton(page, key));
  await page.mouse.move(at.x, at.y);
  for (let i = 0; i < turns; i++) {
    const before = await speed(page);
    await page.mouse.wheel(0, -100);
    await expect.poll(() => speed(page)).toBe(before + 25);
  }
};

test('ft_1_20.AC34 the speed set in a trainer is taken at once, by the bar and the wheel, and holds in another trainer', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en');
  await waitForScene(page, 'menu');
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('profile'); });
  await waitForScene(page, 'profile');
  await openFromStand(page, 'Endings: bring the tune home');
  await waitForScene(page, 'ending');
  await expect.poll(() => lengthOf(page, 'ending'), { timeout: 20_000 }).not.toBeNull();
  const usual = (await lengthOf(page, 'ending'))!;
  await shot(page, 'speed-trainer');
  // what sounds begins again, twice as fast
  await wheelUp(page, 'ending', 4);
  await expect.poll(() => lengthOf(page, 'ending')).toBeCloseTo(usual / 2, 0);
  const at = await buttonPoint(page, 'ending', await speedButton(page, 'ending'));
  await page.mouse.click(at.x, at.y);
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('ending') as unknown as { slideIsOpen: boolean }).slideIsOpen)).toBe(true);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => speed(page)).toBe(225);
  await shot(page, 'speed-trainer-open');
  const isOpen = () => page.evaluate(() => (window.__game.scene.getScene('ending') as unknown as { slideIsOpen: boolean }).slideIsOpen);
  // a key of the piano, Esc and Shift+T close the bar and leave the round open; Shift+T opens it
  await playWithVirtualPiano(page, [60]);
  await expect.poll(isOpen).toBe(false);
  await page.keyboard.press('Shift+T');
  await expect.poll(isOpen).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(isOpen).toBe(false);
  await page.keyboard.press('Shift+T');
  await expect.poll(isOpen).toBe(true);
  await page.keyboard.press('Shift+T');
  await expect.poll(isOpen).toBe(false);
  expect(await page.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'ending'))).toBe(true);
  await page.evaluate(() => { window.__game.scene.stop('ending'); window.__game.scene.start('profile'); });
  await waitForScene(page, 'profile');
  expect(await speed(page)).toBe(225);
  expectNoErrors(errors);
});
