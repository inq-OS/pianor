// Covers ft_1_40.AC1, ft_1_40.AC4 (the place sounds and their setting).
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, sceneButton, waitForScene } from './helpers';

/** The set the place sounds play now: what the game asked for, not what reaches the speakers. */
const playing = (page: Page) => page.evaluate(() => window.__game.registry.get('context').audio.ambience.set as { fire: string | null; surf: number; wind: number });

const open = (page: Page, key: string, data: object = {}) => page.evaluate(([k, d]) => {
  for (const s of window.__game.scene.getScenes(true)) window.__game.scene.stop(s.scene.key);
  window.__game.scene.start(k as string, d as object);
}, [key, data] as const);

test.describe('place sounds (ft_1_40)', () => {
  test('ft_1_40.AC1 the room plays its stove, the knoll its wind, waves and embers, and a play screen is silent', async ({ page }) => {
    // the screens are opened directly, so the page stops at the player list
    const errors = await openGame(page, undefined, 'en', 'profiles');
    await open(page, 'profile');
    await waitForScene(page, 'profile');
    await expect.poll(() => playing(page)).toMatchObject({ fire: 'stove', surf: 0 });
    await open(page, 'knoll');
    await waitForScene(page, 'knoll');
    const knoll = await playing(page);
    expect(knoll.fire).toBe('embers');
    expect(knoll.surf).toBeGreaterThan(0);
    await open(page, 'settings', { page: 1 });
    await waitForScene(page, 'settings');
    await expect.poll(() => playing(page)).toMatchObject({ fire: null, surf: 0, wind: 0 });
    expectNoErrors(errors);
  });

  test('ft_1_40.AC4 the settings book steps the place sounds and keeps the step for the player', async ({ page }) => {
    // the screens are opened directly, so the page stops at the player list
    const errors = await openGame(page, undefined, 'en', 'profiles');
    const volume = () => page.evaluate(() => window.__game.registry.get('context').profiles.ambienceVolume as number);
    expect(await volume()).toBe(2);
    await open(page, 'settings', { page: 1 });
    await waitForScene(page, 'settings');
    // a press goes quieter first, and from off round to the loudest
    await clickButton(page, 'settings', await sceneButton(page, 'settings', 'Place sounds medium'));
    await expect.poll(volume).toBe(1);
    await clickButton(page, 'settings', await sceneButton(page, 'settings', 'Place sounds quiet'));
    await expect.poll(volume).toBe(0);
    await clickButton(page, 'settings', await sceneButton(page, 'settings', 'No sounds of the place'));
    await expect.poll(volume).toBe(3);
    expectNoErrors(errors);
  });
});
