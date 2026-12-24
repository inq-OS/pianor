// Covers ft_Y_20.AC9: a power user brings characters into a scene and sends them away, for this visit only.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { becomePowerUser, clickButton, expectNoErrors, letGameRun, openGame, sceneButton, waitForScene } from './helpers';

const WHO = 'Who is here', UNDO = 'As it was';
interface Knoll { castStates: Record<string, string>; figures: Map<string, unknown>; wanderersHere: { ids: string[]; saying: string | null }; talkState: unknown; castOpen: boolean }

const states = (page: Page, scene = 'knoll') => page.evaluate((s) => (window.__game.scene.getScene(s) as unknown as Knoll).castStates, scene);
const press = async (page: Page, scene: string, label: string) => {
  await expect.poll(() => sceneButton(page, scene, label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, scene, await sceneButton(page, scene, label));
};
const shot = async (page: Page, name: string) => {
  if (!process.env.SHOT_DIR) return;
  await letGameRun(page, 5, 100);
  await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` });
};
/** Who adds a voice to the scene's music now. */
const heard = (page: Page) => page.evaluate(() => [...((window.__game.registry.get('context').placeSounds as unknown as { present: () => string[] | null }).present() ?? [])].sort());

async function toKnoll(page: Page, power: boolean) {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  if (power) await becomePowerUser(page);
  await press(page, 'profile', 'Door');
  await waitForScene(page, 'keriMap');
  await press(page, 'keriMap', 'Grassy knoll');
  await waitForScene(page, 'knoll');
  return errors;
}

test('ft_Y_20.AC9 a power user sends a character away and brings another, who is seen, heard and spoken to; one press gives the day\'s cast back', async ({ page }) => {
  const errors = await toKnoll(page, true);
  await expect.poll(() => states(page)).toMatchObject({ fisherman: 'here', puuvaim: 'here', traveller: 'free' });
  const saved = () => page.evaluate(async () => { const { profiles } = window.__game.registry.get('context'); return JSON.stringify([await profiles.worldOf(profiles.profile.id), await profiles.curriculumOf(profiles.profile.id)]); });
  const before = await saved();
  // whoever else the day brought is heard throughout
  const others = Object.entries(await states(page)).filter(([id, state]) => state === 'here' && !['fisherman', 'puuvaim', 'traveller'].includes(id)).map(([id]) => id);
  await press(page, 'knoll', WHO);
  await shot(page, 'cast-open');
  await press(page, 'knoll', 'Traveler');
  await expect.poll(() => states(page)).toMatchObject({ fisherman: 'here', puuvaim: 'here', traveller: 'here' });
  await expect.poll(() => heard(page)).toEqual([...others, 'fisherman', 'puuvaim', 'traveller'].sort());
  await shot(page, 'cast-all');
  await press(page, 'knoll', 'Oak spirit');
  await expect.poll(() => states(page)).toMatchObject({ fisherman: 'here', puuvaim: 'free', traveller: 'here' });
  expect(await heard(page)).toEqual([...others, 'fisherman', 'traveller'].sort());
  await shot(page, 'cast-changed');
  expect(await saved()).toBe(before);
  // the one brought here asks for nothing: it says what it waits for (ft_1_25.AC10), then that it passes by
  const speak = () => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { pressWanderer(id: string): void }).pressWanderer('traveller'));
  await speak();
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as Knoll).wanderersHere)).toMatchObject({ saying: 'Learn 3 more tunes, and I will come to the bonfire place more often.', asking: false });
  await speak();
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as Knoll).wanderersHere)).toMatchObject({ saying: 'Good to see you. I am only passing by.', asking: false });
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as Knoll).castOpen)).toBe(false);
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as Knoll).wanderersHere.saying), { timeout: 20_000 }).toBeNull();
  // it holds over the map
  await page.keyboard.press('Escape');
  await waitForScene(page, 'keriMap');
  await press(page, 'keriMap', 'Grassy knoll');
  await waitForScene(page, 'knoll');
  await expect.poll(() => states(page)).toMatchObject({ fisherman: 'here', puuvaim: 'free', traveller: 'here' });
  // Esc closes the panel and leaves the scene open
  await press(page, 'knoll', WHO);
  await press(page, 'knoll', UNDO);
  await expect.poll(() => states(page)).toMatchObject({ fisherman: 'here', puuvaim: 'here', traveller: 'free' });
  await page.keyboard.press('Escape');
  await expect.poll(() => sceneButton(page, 'knoll', UNDO)).toBe(-1);
  expect(await sceneButton(page, 'knoll', WHO)).toBeGreaterThanOrEqual(0);
  expectNoErrors(errors);
});

test('ft_Y_20.AC9 it works on the student\'s cast too, and turning the student\'s face or going to the room ends it', async ({ page }) => {
  const errors = await toKnoll(page, true);
  await press(page, 'knoll', 'Only who a student meets now');
  await expect.poll(() => states(page)).toMatchObject({ fisherman: 'free', puuvaim: 'free', traveller: 'free' });
  await press(page, 'knoll', WHO);
  await press(page, 'knoll', 'Fisherman');
  await expect.poll(() => states(page)).toMatchObject({ fisherman: 'here', puuvaim: 'free', traveller: 'free' });
  await shot(page, 'cast-as-student');
  await press(page, 'knoll', 'See everyone again');
  await expect.poll(() => states(page)).toMatchObject({ fisherman: 'here', puuvaim: 'here', traveller: 'free' });
  await press(page, 'knoll', 'Fisherman');
  await expect.poll(async () => (await states(page)).fisherman).toBe('free');
  await page.evaluate(() => { window.__game.scene.stop('knoll'); window.__game.scene.start('profile'); });
  await waitForScene(page, 'profile');
  await page.evaluate(() => { window.__game.scene.stop('profile'); window.__game.scene.start('knoll'); });
  await waitForScene(page, 'knoll');
  await expect.poll(async () => (await states(page)).fisherman).toBe('here');
  // the oak spirit lives in the knoll's tree, so nowhere else
  await page.evaluate(() => { window.__game.scene.stop('knoll'); window.__game.scene.start('docks'); });
  await waitForScene(page, 'docks');
  await press(page, 'docks', WHO);
  await expect.poll(() => states(page, 'docks')).toMatchObject({ fisherman: 'here', puuvaim: 'never', traveller: 'free' });
  await shot(page, 'cast-docks');
  expectNoErrors(errors);
});

test('ft_Y_20.AC9 another player does not have it', async ({ page }) => {
  const errors = await toKnoll(page, false);
  await letGameRun(page, 3, 50);
  expect(await sceneButton(page, 'knoll', WHO)).toBe(-1);
  expectNoErrors(errors);
});
