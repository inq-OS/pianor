// Covers ft_1_62.AC4, ft_1_62.AC5, ft_1_62.AC6, ft_1_62.AC7, ft_1_62.AC8.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, expectNoErrors, openGame, openPiece, sceneButton, sceneTexts, showMenuPageWith, waitForScene } from './helpers';

/** From the main menu into the room of the first player, with learning on, as the student comes in. */
async function toRoom(page: Page) {
  const errors = await openGame(page, '?device=virtual&learn=1', 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  return errors;
}

const inHand = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.chosenInHand as string | undefined);
/** Press the button `label` in scene `key` once it is drawn (the room reads the piece in hand a moment after it opens). */
async function press(page: Page, key: string, label: string): Promise<void> {
  await expect.poll(() => sceneButton(page, key, label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, key, await sceneButton(page, key, label));
}
/** The practice screen is learning bar by bar. */
const learning = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { learn: unknown }).learn !== null);

test('ft_1_62.AC5 ft_1_62.AC4 the room\'s empty sheet opens Kiur\'s Learn book, and the piece learned becomes the piece in hand', async ({ page }) => {
  const errors = await toRoom(page);
  expect(await inHand(page)).toBeUndefined();
  await press(page, 'profile', 'Pick a piece to learn');
  await waitForScene(page, 'menu');
  expect(await sceneTexts(page, 'menu')).toContain('Learn with Kiur');
  await openPiece(page, 'Little Steps');
  expect(await learning(page)).toBe(true);
  await expect.poll(() => inHand(page)).toBe('little-steps');
  expectNoErrors(errors);
});

test('ft_1_62.AC6 ft_1_62.AC7 the strip\'s lit gate starts learning and comes back to the room; the strip opens the map, whose gate comes back to the map', async ({ page }) => {
  const errors = await toRoom(page);
  await page.evaluate(() => window.__game.registry.get('context').profiles.holdPiece('little-steps'));
  // the room drawn again reads the piece in hand
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('profile');
  });
  await waitForScene(page, 'profile');
  await expect.poll(() => sceneTexts(page, 'profile')).toContain('Little Steps');
  // the lit gate: one press into learning, Back to the room
  await press(page, 'profile', 'Notes');
  await waitForScene(page, 'practice');
  expect(await learning(page)).toBe(true);
  await clickToolbar(page, 'back');
  await waitForScene(page, 'profile');
  // the strip elsewhere: the map; a gate there into learning, Back to the map, Back on the map to the room
  await press(page, 'profile', 'The piece\'s map');
  await waitForScene(page, 'pieceMap');
  await expect.poll(() => sceneTexts(page, 'pieceMap')).toEqual(expect.arrayContaining(['Little Steps', 'Notes', '0/4']));
  await press(page, 'pieceMap', 'Notes');
  await waitForScene(page, 'practice');
  expect(await learning(page)).toBe(true);
  await clickToolbar(page, 'back');
  await waitForScene(page, 'pieceMap');
  await clickToolbar(page, 'back');
  await waitForScene(page, 'profile');
  expectNoErrors(errors);
});

test('ft_1_62.AC8 the map\'s swap makes the piece picked the piece in hand and shows its map', async ({ page }) => {
  const errors = await toRoom(page);
  await page.evaluate(() => window.__game.registry.get('context').profiles.holdPiece('little-steps'));
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap');
  });
  await waitForScene(page, 'pieceMap');
  await press(page, 'pieceMap', 'Another piece');
  await waitForScene(page, 'menu');
  expect(await sceneTexts(page, 'menu')).toContain('Your piece in hand');
  await clickButton(page, 'menu', await showMenuPageWith(page, 'Both Hands'));
  await waitForScene(page, 'pieceMap');
  await expect.poll(() => inHand(page)).toBe('both-hands');
  await expect.poll(() => sceneTexts(page, 'pieceMap')).toContain('Both Hands');
  expectNoErrors(errors);
});
