import type { Page } from '@playwright/test';
import { clickButton, expectNoErrors, openGame, profileButton, sceneButton, waitForScene } from './helpers';
import { expect, test } from './fixtures';

/**
 * The teacher's recall cards (core_15 rule 1, slice 3): from the menu through the teacher's gate to the Cards page, a card
 * written with its first item shown on a staff before it is kept, Add keeping it in the player's knowledge, Kiur asking it
 * on the player's next first visit, and a card removed after asking.
 */

async function toCards(page: Page) {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
  await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Cards'));
  await waitForScene(page, 'teacherCards');
  return errors;
}

type Shown = { held: string[]; draft: { topic: string; kind: string; ask: number }; asked: string | null };
const shown = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('teacherCards') as unknown as { shown: Shown }).shown);

test.describe('the teacher\'s recall cards (core_15)', () => {
  test('core_15 rule 1: the teacher adds a card, its first item drawn first, and Kiur asks it on the player\'s next first visit', async ({ page }) => {
    const errors = await toCards(page);
    await expect.poll(async () => (await sceneButton(page, 'teacherCards', 'Add')) >= 0).toBe(true);
    expect((await shown(page)).held).toEqual([]);
    // the staff with the first item is drawn before anything is kept (d286)
    expect(await page.evaluate(() => (window.__game.scene.getScene('teacherCards') as unknown as { staff: unknown }).staff !== null)).toBe(true);
    await clickButton(page, 'teacherCards', await sceneButton(page, 'teacherCards', 'Add'));
    await expect.poll(async () => (await shown(page)).held).toEqual(['teacher#d1-play-half-up']);
    // the same card again: Add waits, so Kiur never asks the same thing twice
    await expect.poll(async () => page.evaluate((i) => (window.__game.scene.getScene('teacherCards').buttons[i] as unknown as { disabled: boolean }).disabled, await sceneButton(page, 'teacherCards', 'Add'))).toBe(true);

    // the player's next first visit: Kiur asks the card
    const name = await page.evaluate(() => {
      const { profiles } = window.__game.registry.get('context');
      const player = (window.__game.scene.getScene('teacherCards') as unknown as { player: string }).player;
      return (profiles.profiles as { id: string; name: string }[]).find((p) => p.id === player)!.name;
    });
    await page.evaluate(() => { (window.__game.scene.getScene('teacherCards') as unknown as { scene: { start(k: string): void } }).scene.start('profiles'); });
    await waitForScene(page, 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, name));
    const asking = () => page.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'kiurAsks'));
    // Space turns the page only while someone talks; with nobody talking it would open the room's first object
    const talks = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { talkState: unknown }).talkState !== null);
    await expect.poll(async () => {
      if (await talks()) await page.keyboard.press('Space');
      return asking();
    }, { timeout: 30_000, intervals: [500] }).toBe(true);
    const cards = await page.evaluate(() => (window.__game.scene.getScene('kiurAsks') as unknown as { run: { current(): { card: { id: string } } | null } }).run.current()?.card.id);
    expect(cards).toBe('teacher#d1-play-half-up');
    expectNoErrors(errors);
  });

  test('core_15 rule 1: a card removed asks first, and the player holds it no more', async ({ page }) => {
    const errors = await toCards(page);
    await expect.poll(async () => (await sceneButton(page, 'teacherCards', 'Add')) >= 0).toBe(true);
    await clickButton(page, 'teacherCards', await sceneButton(page, 'teacherCards', 'Add'));
    await expect.poll(async () => (await shown(page)).held.length).toBe(1);
    const row = await page.evaluate(() => (window.__game.scene.getScene('teacherCards').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label.startsWith('Half steps')));
    await clickButton(page, 'teacherCards', row);
    expect((await shown(page)).asked).toBe('teacher#d1-play-half-up');
    expect((await shown(page)).held).toHaveLength(1);
    await clickButton(page, 'teacherCards', await sceneButton(page, 'teacherCards', 'Remove'));
    await expect.poll(async () => (await shown(page)).held).toEqual([]);
    expectNoErrors(errors);
  });
});
