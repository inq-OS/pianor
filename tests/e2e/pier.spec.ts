// Covers ft_1_19.AC17: from the map the student gets to the pier, down to the platform, round the statue and up and down from it.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, clickButton, expectNoErrors, letGameRun, openGame, sceneButton, waitForScene } from './helpers';

const PLATFORM = 'pier-platform';
interface Round { stand: number; turningTo: number | null; deep: boolean; panning: boolean }
const at = (page: Page) => page.evaluate((k) => {
  const { stand, turningTo, deep, panning } = window.__game.scene.getScene(k) as unknown as Round;
  return { stand, still: turningTo === null && !panning, up: deep };
}, PLATFORM);
/** The names of what leads on where one stands, by the sign each shows. */
const signs = (page: Page, key: string) => page.evaluate((k) => [...(window.__game.scene.getScene(k) as unknown as { exitArrows: Map<string, unknown> }).exitArrows.keys()], key);
const go = async (page: Page, from: string, way: string, to: string) => {
  await clickButton(page, from, await sceneButton(page, from, way));
  await waitForScene(page, to);
  await letGameRun(page, 3, 50);
};
const start = async (page: Page, scene: string) => {
  await page.evaluate((k) => {
    window.__game.scene.stop('menu');
    window.__game.scene.start(k);
  }, scene);
  await waitForScene(page, scene);
  await letGameRun(page, 3, 50);
};
/** Walks round to the left or the right: the way to the left is drawn first. */
const turn = async (page: Page, way: 'left' | 'right') => {
  await expect.poll(() => signs(page, PLATFORM), { timeout: 30_000 }).toContain(`round-${way}`);
  const n = await page.evaluate(([k, last]) => {
    const labels = (window.__game.scene.getScene(k) as unknown as { buttons: { options: { label: string } }[] }).buttons.map((b) => b.options.label);
    return last ? labels.lastIndexOf('Round the statue') : labels.indexOf('Round the statue');
  }, [PLATFORM, way === 'right'] as const);
  await clickButton(page, PLATFORM, n);
};
const settled = (page: Page, stand: number, up = false) => expect.poll(() => at(page), { timeout: 15_000 }).toEqual({ stand, still: true, up });

test('ft_1_19.AC17 from the main menu, by the room and the map, the student comes to the pier, goes down to the platform, walks round the statue to the harbour side and back, and looks up at her from her front', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&sky=day', 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  await go(page, 'profile', 'Door', 'keriMap');
  await go(page, 'keriMap', 'The pier', 'pier');
  await expect.poll(async () => sceneButton(page, 'pier', 'At the statue\'s foot'), { timeout: 30_000 }).toBeGreaterThanOrEqual(0);
  await go(page, 'pier', 'At the statue\'s foot', PLATFORM);

  // one comes down the stairs, and only there lead ways off the platform
  await settled(page, 0);
  await expect.poll(() => signs(page, PLATFORM)).toEqual(expect.arrayContaining(['to-pier', 'to-rocks', 'round-right']));
  expect(await signs(page, PLATFORM)).not.toContain('round-left');

  await turn(page, 'right');
  // nothing is chosen with the keys on the way
  await expect.poll(async () => (await at(page)).still).toBe(false);
  expect(await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { focusables(): unknown[] }).focusables().length, PLATFORM)).toBe(0);
  await settled(page, 1);
  expect(await signs(page, PLATFORM)).toEqual(expect.arrayContaining(['look-up', 'round-left', 'round-right']));
  expect(await signs(page, PLATFORM)).not.toContain('to-pier');

  await clickButton(page, PLATFORM, await sceneButton(page, PLATFORM, 'Look up'));
  await settled(page, 1, true);
  expect(await signs(page, PLATFORM)).toEqual(['look-down']);
  await page.keyboard.press('Escape');
  await settled(page, 1);

  for (const stand of [2, 3, 4]) {
    await turn(page, 'right');
    await settled(page, stand);
  }
  expect(await signs(page, PLATFORM)).toEqual(['round-left']);
  for (const stand of [3, 2, 1, 0]) {
    await turn(page, 'left');
    await settled(page, stand);
  }
  await go(page, PLATFORM, 'The pier', 'pier');
  await go(page, 'pier', 'Village plaza', 'plaza');
  await go(page, 'plaza', 'The pier', 'pier');
  expectNoErrors(errors);
});

test('ft_1_19.AC17 from the rocks by the platform the student sees a few feet down, and no way leads on under the water before there is diving gear', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&sky=day');
  await start(page, PLATFORM);
  await expect.poll(async () => sceneButton(page, PLATFORM, 'Down to the water'), { timeout: 30_000 }).toBeGreaterThanOrEqual(0);
  await go(page, PLATFORM, 'Down to the water', 'pier-down');
  await expect.poll(() => signs(page, 'pier-down')).toEqual(['to-platform']);
  await clickButton(page, 'pier-down', await sceneButton(page, 'pier-down', 'Old steps'));
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('pier-down') as unknown as { lookingAt: string | null }).lookingAt)).toBe('old-steps');
  await go(page, 'pier-down', 'At the statue\'s foot', PLATFORM);
  expect(await activeScenes(page)).not.toContain('pier-down');
  expectNoErrors(errors);
});

test('ft_1_19.AC17 with the keys the focus stays on the way round, also where it ends', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&sky=day');
  await start(page, PLATFORM);
  await expect.poll(() => signs(page, PLATFORM), { timeout: 30_000 }).toContain('round-right');
  const focused = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { focusedButton?: { labelText: string } }).focusedButton?.labelText, PLATFORM);
  // from the gear in the corner down to the way on
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key);
  for (const stand of [1, 2, 3, 4, 3]) {
    expect(await focused()).toBe('Round the statue');
    await page.keyboard.press('Enter');
    await settled(page, stand);
  }
  expectNoErrors(errors);
});

test('ft_1_19.AC17 where one stops the place stays in sight and the keys stay on the way on, also while the way beyond still loads', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&sky=day');
  await start(page, PLATFORM);
  await expect.poll(() => signs(page, PLATFORM), { timeout: 30_000 }).toContain('round-right');
  // the leg beyond the third stand never comes
  await page.evaluate((k) => {
    interface Legs { ready(key: string): unknown; load(key: string): Promise<unknown> }
    const { legs } = (window.__game.scene.getScene(k) as unknown as { life: { round: { legs: Legs } } }).life.round;
    const ready = legs.ready.bind(legs), load = legs.load.bind(legs);
    legs.ready = (key) => (key === 'side' ? null : ready(key));
    legs.load = (key) => (key === 'side' ? new Promise(() => undefined) : load(key));
  }, PLATFORM);
  const focused = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { focusedButton?: { labelText: string } }).focusedButton?.labelText, PLATFORM);
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key);
  for (const stand of [1, 2]) {
    await page.keyboard.press('Enter');
    await settled(page, stand);
    expect(await signs(page, PLATFORM)).toEqual(expect.arrayContaining(['round-left', 'round-right']));
    expect(await focused()).toBe('Round the statue');
  }
  expectNoErrors(errors);
});
