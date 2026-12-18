import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, waitForScene } from './helpers';

/** What the warden's room draws of the window and of Kiur: the images the scene named, and the state it holds. */
const room = (page: Page) => page.evaluate(() => {
  const scene = window.__game.scene.getScene('profile') as unknown as { windowOpen: boolean; children: { list: { name?: string }[] } };
  const names = scene.children.list.flatMap((o) => (o as { list?: { name?: string }[] }).list ?? [o]).map((o) => o.name ?? '');
  return { open: scene.windowOpen, window: names.filter((n) => n.startsWith('window:')).length, awake: names.includes('awake:kiur') };
});

const sendWanderer = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  const d = new Date();
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ok = await profiles.saveCurriculum(profiles.profiles[0].id, { base: 85, pieces: [], calendar: [], cast: { sent: [{ wanderer: 'traveller', day, piece: 'little-steps' }] } });
  if (!ok) throw new Error('the curriculum was not saved');
});

test.describe('the room while a character stands in a scene (ft_1_66)', () => {
  test('ft_1_66.AC2 the lighthouse window shuts and Kiur sleeps on the bed while nobody stands in a scene', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await page.waitForTimeout(800);
    expect(await room(page)).toEqual({ open: false, window: 0, awake: true });
    expectNoErrors(errors);
  });

  test('ft_1_66.AC3 ft_1_66.AC4 the lighthouse window opens, with its curtains in two looks, and Kiur sits on its sill when the teacher sent a wanderer for today', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await sendWanderer(page);
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await expect.poll(async () => (await room(page)).open).toBe(true);
    // the redraw laid the window's two looks (calm and blown) and Kiur has no sleeping second look
    await expect.poll(async () => room(page)).toEqual({ open: true, window: 2, awake: false });
    await page.screenshot({ path: 'test-results/kiur-window-open.png' });
    expectNoErrors(errors);
  });
});
