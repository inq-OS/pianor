import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, buttonPoint, clickButton, expectNoErrors, openGame, sceneButton, waitForScene } from './helpers';

/** What the warden's room draws of the window and of Kiur: the images the scene named, and where he sits awake (his picture's corner), null asleep. */
const room = (page: Page) => page.evaluate(() => {
  const scene = window.__game.scene.getScene('profile') as unknown as { windowOpen: boolean; children: { list: { name?: string }[] }; root: { getByName(name: string): { visible: boolean; x: number; y: number } | null } };
  const names = scene.children.list.flatMap((o) => (o as { list?: { name?: string }[] }).list ?? [o]).map((o) => o.name ?? '');
  const kiur = scene.root.getByName('kiur');
  return { open: scene.windowOpen, window: names.filter((n) => n.startsWith('window:')).length, awake: kiur?.visible ? { x: Math.round(kiur.x), y: Math.round(kiur.y) } : null };
});

const sendWanderer = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  const d = new Date();
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ok = await profiles.saveCurriculum(profiles.profiles[0].id, { base: 85, pieces: [], calendar: [], cast: { sent: [{ wanderer: 'traveller', day, piece: 'little-steps' }] } });
  if (!ok) throw new Error('the curriculum was not saved');
});

test.describe('the room while a character stands in a scene (ft_1_66)', () => {
  test('ft_1_66.AC2 the lighthouse window shuts and by night Kiur sleeps on the bed while nobody stands in a scene', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&kiur=free&sky=night', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await page.waitForTimeout(800);
    expect(await room(page)).toEqual({ open: false, window: 0, awake: null });
    // ft_1_66.AC14: with nobody to meet it is only a window, with nothing to press
    expect(await buttonLabels(page)).not.toContain('Who is out there?');
    expectNoErrors(errors);
  });

  test('ft_1_66.AC3 ft_1_66.AC4 the lighthouse window opens, with its curtains in two looks, and Kiur sits on its sill when the teacher sent a wanderer for today', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&kiur=free', 'en', 'profiles');
    await sendWanderer(page);
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await expect.poll(async () => (await room(page)).open).toBe(true);
    // the redraw laid the window's two looks (calm and blown), and Kiur is awake on its sill, at the left of the picture
    await expect.poll(async () => (await room(page)).window).toBe(2);
    // a slow read of the day finds him elsewhere first: then he wakes, or ends what he does, and flies there
    await expect.poll(async () => { const { awake } = await room(page); return awake !== null && awake.x < 24 && awake.y < 44; }, { timeout: 20_000 }).toBe(true);
    await page.screenshot({ path: 'test-results/kiur-window-open.png' });
    expectNoErrors(errors);
  });
});

const buttonLabels = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { buttons: { options: { label: string } }[] }).buttons.map((b) => b.options.label));

/** How far the visit through the window has come, and whose postcards lie on the board. */
const state = (page: Page) => page.evaluate(() => {
  const scene = window.__game.scene.getScene('profile') as unknown as { meet: string; root: { list: { name?: string }[] } };
  return { meet: scene.meet, cards: scene.root.list.flatMap(({ name }) => (name?.startsWith('meet:') ? [name.slice(5)] : [])) };
});

/** The room with a wanderer sent by the teacher for today, its window open. */
async function openRoom(page: Page, query = '') {
  const errors = await openGame(page, `?device=virtual&kiur=free&sky=day${query}`, 'en', 'profiles');
  await sendWanderer(page);
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  await expect.poll(() => buttonLabels(page)).toContain('Who is out there?');
  return errors;
}
/** A press on the window's upper part: on its sill sits Kiur, who has his own board. */
const pressWindow = async (page: Page) => {
  const { x, y } = await buttonPoint(page, 'profile', await sceneButton(page, 'profile', 'Who is out there?'));
  await page.mouse.click(x, y - 40);
};

/** The traveler's postcard among the buttons. */
const travellerCard = async (page: Page) => (await buttonLabels(page)).findIndex((label) => label.startsWith('Traveler:'));

test('ft_1_66.AC14 a press on the open window sends Kiur out, he is back with who can be met, and takes the student to the one picked', async ({ page }) => {
  const errors = await openRoom(page);
  await pressWindow(page);
  expect(await state(page)).toEqual({ meet: 'sent', cards: [] });
  await expect.poll(async () => (await state(page)).meet).toBe('open');
  expect((await state(page)).cards).toContain('traveller');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/kiur-brings.png' });
  // Esc puts them away, and a press on the window brings them again
  await page.keyboard.press('Escape');
  expect(await state(page)).toEqual({ meet: 'shut', cards: [] });
  await pressWindow(page);
  await page.keyboard.press('Escape');
  expect((await state(page)).meet).toBe('shut');
  await pressWindow(page);
  // pressed again while he is out they are shown at once
  await pressWindow(page);
  expect((await state(page)).meet).toBe('open');
  // he comes in to them while the student looks
  await page.waitForTimeout(2500);
  await clickButton(page, 'profile', await travellerCard(page));
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { meet: string }).meet)).toBe('ride');
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'test-results/kiur-ride.png' });
  // out of the window with the student on his back, and the place opens with the traveler in it
  await expect.poll(() => page.evaluate(() => window.__game.scene.getScenes(true).some((s: unknown) => (s as { wanderersHere?: { ids: string[] } }).wanderersHere?.ids.includes('traveller')))).toBe(true);
  expectNoErrors(errors);
});

test('ft_1_66.AC14 Kiur pressed on the open window\'s sill offers it beside his own two, and with reduced motion the postcards are there at once', async ({ page }) => {
  const errors = await openRoom(page, '&motion=still');
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Kiur'));
  // a double tap on it presses none of the postcards that open under it, and does not close them
  const { x, y } = await buttonPoint(page, 'profile', await sceneButton(page, 'profile', 'Meet'));
  await page.mouse.dblclick(x, y);
  await expect.poll(async () => (await state(page)).meet).toBe('open');
  await page.waitForTimeout(700);
  expect((await state(page)).meet).toBe('open');
  await page.mouse.dblclick(200, 500);
  expect((await state(page)).meet).toBe('shut');
  await pressWindow(page);
  // the name's plate is pressed like the picture
  const card = await buttonPoint(page, 'profile', await travellerCard(page));
  await page.mouse.click(card.x, card.y + 74);
  await expect.poll(async () => (await activeScenes(page)).includes('profile')).toBe(false);
  expectNoErrors(errors);
});

test('ft_1_66.AC14 a key during the ride is there at once', async ({ page }) => {
  const errors = await openRoom(page);
  await pressWindow(page);
  await pressWindow(page);
  await clickButton(page, 'profile', await travellerCard(page));
  await expect.poll(async () => (await state(page)).meet).toBe('ride');
  await page.waitForTimeout(700);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await activeScenes(page)).includes('profile'), { timeout: 1000 }).toBe(false);
  expectNoErrors(errors);
});
