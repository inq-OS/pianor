// Covers ft_1_07.AC18: the page where a player dresses the student, after the name and again from the player's card.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { addPlayer, clickButton, expectNoErrors, goToMainMenu, lookDone, openGame, profileButton, sceneButton, typeName, waitForScene } from './helpers';

const saved = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.studentLook as Record<string, string>);
const worn = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('look').buttons as { active: boolean; labelText: string }[]).filter((b) => b.active).map((b) => b.labelText));
const press = async (page: Page, label: string) => clickButton(page, 'look', await sceneButton(page, 'look', label));

test('ft_1_07.AC18 a new player\'s book opens on the student: hat, stripes and hair are put on by a press and kept', async ({ page }) => {
  const errors = await openGame(page);
  await goToMainMenu(page);
  await clickButton(page, 'profiles', await profileButton(page, 'New player'));
  await typeName(page, 'KAI');
  await waitForScene(page, 'look');
  expect(await worn(page)).toEqual(['Stocking cap', 'Navy stripes', 'Short hair', 'Brown hair']);
  for (const label of ['Beret', 'Green stripes', 'Braids', 'Blond hair']) await press(page, label);
  await expect.poll(() => worn(page)).toEqual(['Beret', 'Green stripes', 'Braids', 'Blond hair']);
  await lookDone(page);
  await page.reload();
  await page.waitForFunction(() => window.__game !== undefined);
  await waitForScene(page, 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'KAI'));
  await waitForScene(page, 'profile');
  expect(await saved(page)).toEqual({ hat: 'beret', stripes: 'moss', hair: 'plaits', hairColour: 'blond' });
  expectNoErrors(errors);
});

test('ft_1_07.AC18 the face on the player\'s card opens the page again, and Back returns to the room', async ({ page }) => {
  const errors = await openGame(page);
  await goToMainMenu(page);
  await addPlayer(page, 'KAI');
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your card'));
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Change my look'));
  await waitForScene(page, 'look');
  await press(page, 'Three-cornered hat');
  await expect.poll(async () => (await saved(page)).hat).toBe('tricorn');
  await page.keyboard.press('Escape');
  await waitForScene(page, 'profile');
  expectNoErrors(errors);
});

test('ft_1_07.AC18 the arrow keys reach every hat, shirt and hair, and Enter puts one on', async ({ page }) => {
  const errors = await openGame(page);
  await goToMainMenu(page);
  await clickButton(page, 'profiles', await profileButton(page, 'New player'));
  await typeName(page, 'KAI');
  await waitForScene(page, 'look');
  const focus = () => page.evaluate(() => (window.__game.scene.getScene('look').buttons as { focused: boolean; labelText: string }[]).find((b) => b.focused)?.labelText ?? null);
  const rows = [['Stocking cap', 'Bobble hat', 'Beret', 'Rain hat'], ['Sun hat', 'Kerchief', 'Three-cornered hat']];
  for (let i = 0; i < 12 && (await focus()) !== 'Stocking cap'; i++) await page.keyboard.press(i < 1 ? 'ArrowDown' : i % 2 ? 'ArrowUp' : 'ArrowLeft');
  for (const row of rows) for (const [i, hat] of row.entries()) {
    if (i === 0 && row !== rows[0]) { for (const _ of rows[0]!.slice(1)) await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowDown'); }
    else if (i > 0) await page.keyboard.press('ArrowRight');
    await expect.poll(focus).toBe(hat);
  }
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await saved(page)).hat).toBe('tricorn');
  await page.keyboard.press('ArrowDown');
  await expect.poll(focus).toBe('Green stripes');
  expectNoErrors(errors);
});
