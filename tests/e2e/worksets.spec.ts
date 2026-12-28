// Covers ft_1_65.AC1, ft_1_65.AC3, ft_1_65.AC5, ft_1_65.AC7, ft_1_65.AC8, ft_1_65.AC9.
// The book's three worksets (ft_1_65): a piece put into one from All with real clicks, the workset opened at its ribbon,
// the piece taken out from its card's choices, and the book opening at the workset used last on the next visit.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, allMenuTitles, bookTool, clickButton, expectNoErrors, openCardChoices, openGame, openPiece, openRoomPiano, playWithKeys, sceneButton, toScoreScreen, songsButton, waitForScene } from './helpers';

type Button = { screenCenter(): { x: number; y: number } };
type Menu = { hideButtons: Map<string, Button>; worksetChoices: Map<number, Button>; worksetButtons: Map<number, Button>; workset: number | null; slots: { id: string }[] };
const menu = (page: Page) => page.evaluate(() => ({ workset: (window.__game.scene.getScene('menu') as unknown as Menu).workset, ids: (window.__game.scene.getScene('menu') as unknown as Menu).slots.map((s) => s.id) }));
const inWorkset = (page: Page, n: number) => page.evaluate((k) => [...(window.__game.registry.get('context') as { profiles: { worksetIds(n: number): string[] } }).profiles.worksetIds(k)], n);

/** Presses a button of the book (a card's outer button by piece id, a workset choice or a workset's ribbon by number, a bookmark) with the real mouse. */
async function press(page: Page, map: 'hideButtons' | 'worksetChoices' | 'worksetButtons' | 'bookmarkButtons', key: string | number): Promise<void> {
  const point = await page.evaluate(({ m, k }) => {
    const button = ((window.__game.scene.getScene('menu') as unknown as Record<string, Map<string | number, Button>>)[m]!).get(k)!;
    const c = button.screenCenter();
    const canvas = document.querySelector('canvas')!;
    const r = canvas.getBoundingClientRect();
    return { x: r.left + (c.x / canvas.width) * r.width, y: r.top + (c.y / canvas.height) * r.height };
  }, { m: map, k: key });
  await page.mouse.click(point.x, point.y);
}

async function shot(page: Page, name: string): Promise<void> {
  if (process.env.WORKSET_SHOTS) await page.screenshot({ path: `test-logs/worksets/${name}.png` });
}

test('ft_1_65.AC1 ft_1_65.AC5 a piece is put into workset 2 from All, listed alone there, and taken out from its card\'s choices', async ({ page }) => {
  const errors = await openGame(page);
  expect(await page.evaluate(() => [...(window.__game.scene.getScene('menu') as unknown as Menu).worksetButtons.keys()])).toEqual([1, 2, 3]);
  const all = await allMenuTitles(page);
  const { ids } = await menu(page);
  const id = ids[0]!;
  await shot(page, '1-book-at-all');

  // the card's three dots open its choices; 2 puts it in, lit
  await openCardChoices(page, id);
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as Menu).worksetChoices.size)).toBe(3);
  await press(page, 'worksetChoices', 2);
  await expect.poll(() => inWorkset(page, 2)).toEqual([id]);
  await shot(page, '2-choices-open-2-lit');
  expect(await inWorkset(page, 1)).toEqual([]);

  // the ribbon opens workset 2: that piece alone; All still has every piece
  await expect(async () => {
    await press(page, 'worksetButtons', 2);
    expect((await menu(page)).workset).toBe(2);
  }).toPass({ timeout: 20_000 });
  await waitForScene(page, 'menu');
  expect((await menu(page)).ids).toEqual([id]);
  await shot(page, '3-workset-2-open');

  // the lit numeral among its card's choices takes it out of the workset, and it stays in the book
  await openCardChoices(page, id);
  await press(page, 'worksetChoices', 2);
  await expect.poll(() => inWorkset(page, 2)).toEqual([]);
  // its card stays faint where it stood, its button putting it back as it was
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { putBackOf: { card: string } | null }).putBackOf?.card)).toBe(id);
  expect((await menu(page)).ids).toEqual([id]);
  await shot(page, '4-taken-out-faint');
  await expect.poll(() => page.evaluate((k) => ((window.__game.scene.getScene('menu') as unknown as { hideButtons: Map<string, { options: { label: string } }> }).hideButtons.get(k)?.options.label), id)).toBe('Put back in workset 2');
  await press(page, 'hideButtons', id);
  await expect.poll(() => inWorkset(page, 2)).toEqual([id]);
  await expect.poll(() => page.evaluate((k) => ((window.__game.scene.getScene('menu') as unknown as { hideButtons: Map<string, { options: { label: string } }> }).hideButtons.get(k)?.options.label), id)).toBe('More for this piece');
  // out again: the book opening at another page lets the card go
  await openCardChoices(page, id);
  await press(page, 'worksetChoices', 2);
  await expect.poll(() => inWorkset(page, 2)).toEqual([]);
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { putBackOf: { card: string } | null }).putBackOf?.card)).toBe(id);
  await page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { filterBook: (c: { composer: null }) => void }).filterBook({ composer: null }));
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { putBackOf: unknown }).putBackOf)).toBeNull();
  await expect.poll(async () => (await menu(page)).ids).toEqual([]);
  // and once the book opens elsewhere and comes back, it stays gone
  await press(page, 'bookmarkButtons', 'all');
  await expect.poll(async () => (await menu(page)).workset).toBeNull();
  expect(await allMenuTitles(page)).toEqual(all);
  await expect(async () => {
    await press(page, 'worksetButtons', 2);
    expect((await menu(page)).workset).toBe(2);
  }).toPass({ timeout: 20_000 });
  await expect.poll(async () => (await menu(page)).ids).toEqual([]);
  expectNoErrors(errors);
});

test('ft_1_65.AC3 the book opens at the workset used last on the next visit, and at All when that workset is empty', async ({ page }) => {
  const errors = await openGame(page);
  const { ids } = await menu(page);
  await openCardChoices(page, ids[0]!);
  await press(page, 'worksetChoices', 1);
  await expect.poll(() => inWorkset(page, 1)).toEqual([ids[0]]);
  await expect(async () => {
    await press(page, 'worksetButtons', 1);
    expect((await menu(page)).workset).toBe(1);
  }).toPass({ timeout: 20_000 });
  await waitForScene(page, 'menu');

  // to the room and back: the book opens at workset 1
  await page.keyboard.press('Escape');
  await waitForScene(page, 'profile');
  await openRoomPiano(page);
  await expect.poll(async () => (await menu(page)).workset).toBe(1);
  expect((await menu(page)).ids).toEqual([ids[0]]);

  // emptied, the next visit opens at All
  await openCardChoices(page, ids[0]!);
  await press(page, 'worksetChoices', 1);
  await expect.poll(() => inWorkset(page, 1)).toEqual([]);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'profile');
  await openRoomPiano(page);
  await expect.poll(async () => (await menu(page)).workset).toBeNull();
  expectNoErrors(errors);
});

test('ft_1_65.AC7 a song\'s single part is put into a workset from its song page and is a card of its own there', async ({ page }) => {
  const errors = await openGame(page);
  await clickButton(page, 'menu', await bookTool(page, 'Songs'));
  await waitForScene(page, 'songs');
  await clickButton(page, 'songs', await songsButton(page, 'Made-up Morning'));
  await waitForScene(page, 'song');
  // the first part row with a piece of its own: the intro; chosen, its button opens the choices, 3 puts it in
  expect(await sceneButton(page, 'song', 'Put in a workset')).toBe(-1);
  await clickButton(page, 'song', await sceneButton(page, 'song', '1 Intro'));
  await expect.poll(() => sceneButton(page, 'song', 'Put in a workset')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'song', await sceneButton(page, 'song', 'Put in a workset'));
  await expect.poll(() => sceneButton(page, 'song', 'Put in workset 3')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'song', await sceneButton(page, 'song', 'Put in workset 3'));
  await expect.poll(() => inWorkset(page, 3)).toEqual(['morning-song-intro']);
  await expect.poll(() => sceneButton(page, 'song', 'Take out of workset 3')).toBeGreaterThanOrEqual(0);
  await shot(page, '5-song-part-in-workset-3');

  // back in the book, workset 3 holds the intro as a card of its own
  await page.keyboard.press('Escape');
  await waitForScene(page, 'songs');
  await page.keyboard.press('Escape');
  await waitForScene(page, 'menu');
  await expect(async () => {
    await press(page, 'worksetButtons', 3);
    expect((await menu(page)).workset).toBe(3);
  }).toPass({ timeout: 20_000 });
  await waitForScene(page, 'menu');
  expect((await menu(page)).ids).toEqual(['morning-song-intro']);
  await shot(page, '6-workset-3-song-part');
  expectNoErrors(errors);
});

/** Presses the score screen's workset button (ft_1_65 rule 7) with the real mouse, once the screen shows it as `label` (drawn again after the last press). */
async function pressAdd(page: Page, label: string): Promise<void> {
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('results') as unknown as { addButton: { options: { label: string } } | null }).addButton?.options.label)).toBe(label);
  const point = await page.evaluate(() => {
    const button = (window.__game.scene.getScene('results') as unknown as { addButton: Button | null }).addButton;
    if (!button) throw new Error('the score screen offers no workset');
    const c = button.screenCenter();
    const canvas = document.querySelector('canvas')!;
    const r = canvas.getBoundingClientRect();
    return { x: r.left + (c.x / canvas.width) * r.width, y: r.top + (c.y / canvas.height) * r.height };
  });
  await page.mouse.click(point.x, point.y);
}

test('ft_1_65.AC8 a piece played from outside every workset is put into the workset opened last from the score screen, and a second press takes it out', async ({ page }) => {
  const errors = await openGame(page);
  // workset 2 opened last, then back to All
  await expect(async () => {
    await press(page, 'worksetButtons', 2);
    expect((await menu(page)).workset).toBe(2);
  }).toPass({ timeout: 20_000 });
  await press(page, 'bookmarkButtons', 'all');
  await expect.poll(async () => (await menu(page)).workset).toBeNull();

  await openPiece(page, 'Little Steps');
  await playWithKeys(page, LITTLE_STEPS);
  await toScoreScreen(page);
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('results') as unknown as { addTo: number | null }).addTo)).toBe(2);
  await shot(page, '7-score-screen-add');
  await pressAdd(page, 'Put in workset 2');
  await expect.poll(() => inWorkset(page, 2)).toEqual(['little-steps']);
  await shot(page, '8-score-screen-added');
  await pressAdd(page, 'Take out of workset 2');
  await expect.poll(() => inWorkset(page, 2)).toEqual([]);
  await pressAdd(page, 'Put in workset 2');
  await expect.poll(() => inWorkset(page, 2)).toEqual(['little-steps']);
  expect(await inWorkset(page, 1)).toEqual([]);

  // played again from inside a workset, the screen offers nothing
  await page.keyboard.press('Escape');
  await waitForScene(page, 'menu');
  await openPiece(page, 'Little Steps');
  await playWithKeys(page, LITTLE_STEPS);
  await toScoreScreen(page);
  expect(await page.evaluate(() => (window.__game.scene.getScene('results') as unknown as { addButton: unknown }).addButton)).toBeNull();
  expectNoErrors(errors);
});

type Tidy = { tidy: { n: number; rows: { id: string; reason: string; days: number }[] } | null; tidyButtons: Button[] };
const tidy = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as Tidy).tidy);

/** Presses one of the tidy card's buttons with the real mouse: a row's take-out by index, then all, then the tick. */
async function pressTidy(page: Page, index: number): Promise<void> {
  const point = await page.evaluate((i) => {
    const c = (window.__game.scene.getScene('menu') as unknown as Tidy).tidyButtons[i]!.screenCenter();
    const canvas = document.querySelector('canvas')!;
    const r = canvas.getBoundingClientRect();
    return { x: r.left + (c.x / canvas.width) * r.width, y: r.top + (c.y / canvas.height) * r.height };
  }, index);
  await page.mouse.click(point.x, point.y);
}

test('ft_1_65.AC9 a workset past the limit offers its resting pieces once a day; a row takes one out, all takes the rest', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&now=2000-02-01T12:00:00Z');
  // workset 1 holds 22 pieces never played, put in a month before (synthetic: the times are set by hand)
  const ids = await page.evaluate(async () => {
    const profiles = (window.__game.registry.get('context') as { profiles: { setInWorkset(n: number, id: string, inside: boolean): Promise<boolean>; setWorksetOpened(n: number): Promise<boolean> } }).profiles;
    const all = (window.__game.registry.get('context') as { pieces: { list(): { chart: { id: string } }[] } }).pieces.list().map((p) => p.chart.id).slice(0, 22);
    for (const id of all) await profiles.setInWorkset(1, id, true);
    await profiles.setWorksetOpened(1);
    const active = (profiles as unknown as { active: { settings: { pieces: { worksetAdded?: Record<string, string> } } } }).active;
    active.settings.pieces.worksetAdded = Object.fromEntries(all.map((id) => [id, '2000-01-01T12:00:00.000Z']));
    return all;
  });
  await page.keyboard.press('Escape');
  await waitForScene(page, 'profile');
  await openRoomPiano(page);
  await expect.poll(async () => (await tidy(page))?.rows.length).toBe(6);
  const first = (await tidy(page))!;
  expect(first.n).toBe(1);
  expect(first.rows.every((r) => r.reason === 'unplayed' && r.days === 31)).toBe(true);
  await shot(page, '11-tidy-card');

  // a row's button takes that piece out; the card stays with the others
  await pressTidy(page, 0);
  await expect.poll(async () => (await inWorkset(page, 1)).length).toBe(21);
  expect(await inWorkset(page, 1)).not.toContain(first.rows[0]!.id);
  await expect.poll(async () => (await tidy(page))?.rows.length).toBe(5);
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as Tidy).tidyButtons.length)).toBe(7);
  // all takes the rest it lists out, and the card closes
  await pressTidy(page, 5);
  await expect.poll(async () => (await inWorkset(page, 1)).length).toBe(16);
  await expect.poll(() => tidy(page)).toBeNull();
  expect(ids).toHaveLength(22);

  // the same day the card does not come again, even past the limit
  await page.evaluate(async (all) => {
    const profiles = (window.__game.registry.get('context') as { profiles: { setInWorkset(n: number, id: string, inside: boolean): Promise<boolean> } }).profiles;
    for (const id of all) await profiles.setInWorkset(1, id, true);
  }, ids);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'profile');
  await openRoomPiano(page);
  await expect.poll(async () => (await menu(page)).workset).toBe(1);
  expect(await tidy(page)).toBeNull();
  expectNoErrors(errors);
});
