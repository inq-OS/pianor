// Covers ft_1_80.AC1, ft_1_80.AC3, ft_1_80.AC4, ft_1_80.AC5, ft_1_80.AC6, ft_1_80.AC8, ft_1_80.AC9, ft_1_80.AC11, ft_1_80.AC12, ft_1_80.AC13.
// One song, one card (ft_1_80): three made-up versions of one song are one entry of the book, and the button beside the title
// in practice switches between them.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { E2E_FIXED_TIME, clickButton, expectNoErrors, makePowerUser, openDetails, openCardChoices, openGame, openPiece, openRoomPiano, profileButton, sceneTexts, showMenuPageWith, waitForScene } from './helpers';

type Button = { options: { label: string }; screenCenter(): { x: number; y: number } };
type Files = { meta: { id: string; title: string; status: string }; chart: { id: string; title: string }; difficulty?: number }[];

const VERSIONS = ['river-song-beginner', 'river-song-eighths', 'river-song-full'] as const;

/** Three versions of "River Song", their notes three of the game's own pieces', put into the running game's catalogue: no piece of the repository has versions yet. */
async function addVersions(page: Page): Promise<void> {
  await page.evaluate((ids) => {
    const { pieces } = window.__game.registry.get('context') as { pieces: { sources: { files: Files }; refresh(): void } };
    const files = pieces.sources.files;
    ['mary-had-a-little-lamb', 'au-clair-de-la-lune', 'bach-prelude-in-c-bwv846'].forEach((from, i) => {
      const file = files.find((f) => f.meta.id === from)!;
      const chart = { ...file.chart, id: ids[i]!, title: 'River Song' };
      delete (chart as { titles?: unknown }).titles;
      files.push({ meta: { ...file.meta, id: ids[i]!, title: 'River Song', status: 'approved', composer: 'Test Composer' } as Files[number]['meta'], chart, difficulty: [4, 12, 45][i]! });
    });
    pieces.refresh();
    window.__game.scene.start('menu', {});
  }, VERSIONS);
  await waitForScene(page, 'menu');
}

const cards = (page: Page) => page.evaluate(() => {
  const menu = window.__game.scene.getScene('menu') as unknown as { shown: { chart: { id: string; title: string } }[] };
  return menu.shown.filter((p) => p.chart.title === 'River Song').map((p) => p.chart.id);
});
const playing = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { fullChart: { id: string } }).fullChart.id);

async function press(page: Page, at: { x: number; y: number }): Promise<void> {
  const point = await page.evaluate((c) => {
    const canvas = document.querySelector('canvas')!;
    const r = canvas.getBoundingClientRect();
    return { x: r.left + (c.x / canvas.width) * r.width, y: r.top + (c.y / canvas.height) * r.height };
  }, at);
  await page.mouse.click(point.x, point.y);
}

/** Opens the button beside the title and gives where each choice stands, top to bottom. */
async function openVersions(page: Page): Promise<{ label: string; active: boolean; x: number; y: number }[]> {
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { versionsButton: Button | null }).versionsButton !== null)).toBe(true);
  await press(page, await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { versionsButton: Button }).versionsButton.screenCenter()));
  const read = () => page.evaluate(() => ((window.__game.scene.getScene('practice') as unknown as { menu: { buttons: (Button & { active: boolean })[] } | null }).menu?.buttons ?? []).map((b) => ({ label: b.options.label, active: b.active, ...b.screenCenter() })));
  await expect.poll(async () => (await read()).length).toBe(3);
  return read();
}

async function shot(page: Page, name: string): Promise<void> {
  if (process.env.VERSION_SHOTS) await page.screenshot({ path: `test-logs/versions/${name}.png` });
}

test('ft_1_80.AC1 ft_1_80.AC4 ft_1_80.AC5 three versions are one card, and the button beside the title switches between them', async ({ page }) => {
  await page.clock.setFixedTime(E2E_FIXED_TIME).catch(() => undefined);
  const errors = await openGame(page);
  await addVersions(page);
  expect(await cards(page)).toEqual([VERSIONS[0]]);
  await openPiece(page, 'River Song');
  await waitForScene(page, 'practice');
  expect(await playing(page)).toBe(VERSIONS[0]);
  await shot(page, '2-practice');

  const choices = await openVersions(page);
  expect(choices.map((c) => c.active)).toEqual([true, false, false]);
  expect(choices[2]!.label).toContain('35 bars');
  await shot(page, '3-choice');
  // a piano key closes the choice, so the staff is never covered while notes are judged
  await page.evaluate(() => { window.__virtualDevice!.press(60); window.__virtualDevice!.release(60); });
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { menu: unknown }).menu)).toBeNull();
  await press(page, (await openVersions(page))[2]!);
  await expect.poll(() => playing(page)).toBe(VERSIONS[2]);
  await waitForScene(page, 'practice');
  await shot(page, '4-full-version');

  // back in the book the song is still one card, now at the version picked
  await page.keyboard.press('Escape');
  await waitForScene(page, 'menu');
  expect(await cards(page)).toEqual([VERSIONS[2]]);
  await shot(page, '1-book');
  expectNoErrors(errors);
});

test('ft_1_80.AC13 Shift+V opens the versions, the arrows walk them, Esc closes them and Enter picks one', async ({ page }) => {
  await page.clock.setFixedTime(E2E_FIXED_TIME).catch(() => undefined);
  const errors = await openGame(page);
  await addVersions(page);
  await openPiece(page, 'River Song');
  await waitForScene(page, 'practice');
  /** The place of the choice the keyboard is on: null with the menu closed, -1 with no focus. */
  const focused = () => page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as { menu: { buttons: unknown[] } | null; focusedButton?: unknown };
    return scene.menu ? scene.menu.buttons.indexOf(scene.focusedButton) : null;
  });
  await page.keyboard.press('Shift+V');
  await expect.poll(focused).toBe(0);
  await shot(page, '14-key');
  await page.keyboard.press('Shift+V');
  await expect.poll(focused).toBeNull();
  await page.keyboard.press('Shift+V');
  await page.keyboard.press('ArrowDown');
  await expect.poll(focused).toBe(1);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect.poll(focused).toBe(2);
  // Esc closes the choice and stays in the piece
  await page.keyboard.press('Escape');
  await expect.poll(focused).toBeNull();
  await waitForScene(page, 'practice');
  expect(await playing(page)).toBe(VERSIONS[0]);
  // opened with the mouse, the arrows walk it from the version played, and Space does not start the play over under it
  await openVersions(page);
  expect(await focused()).toBe(-1);
  await page.keyboard.press('Space');
  expect(await focused()).toBe(-1);
  await page.keyboard.press('ArrowDown');
  await expect.poll(focused).toBe(1);
  await page.keyboard.press('Enter');
  await expect.poll(() => playing(page)).toBe(VERSIONS[1]);
  expectNoErrors(errors);
});

test('ft_1_80.AC6 a workset and a pin hold the song, whichever version was put in', async ({ page }) => {
  const errors = await openGame(page);
  await addVersions(page);
  await page.evaluate(async (ids) => {
    const { profiles } = window.__game.registry.get('context') as { profiles: { setInWorkset(n: number, id: string, inside: boolean): Promise<boolean>; setPiecePinned(id: string, on: boolean): Promise<boolean>; chooseVersion(id: string, versions: readonly string[]): Promise<boolean>; setWorksetOpened(n: number): Promise<boolean> } };
    await profiles.setInWorkset(2, ids[0], true);
    await profiles.setInWorkset(2, ids[1], true);
    await profiles.setPiecePinned(ids[0], true);
    await profiles.setPiecePinned(ids[1], true);
    await profiles.chooseVersion(ids[2], ids);
    await profiles.setWorksetOpened(2);
  }, VERSIONS);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'profile');
  await openRoomPiano(page);
  expect(await cards(page)).toEqual([VERSIONS[2]]);
  // the score screen after another version does not offer to put the song in again
  expect(await page.evaluate((id) => {
    const results = window.__game.scene.getScene('results') as unknown as { chartId: string; heldAsSong(): boolean };
    results.chartId = id;
    return results.heldAsSong();
  }, VERSIONS[2])).toBe(true);
  // one press lets go of both pins
  await openCardChoices(page, VERSIONS[2]);
  await press(page, await page.evaluate((id) => (window.__game.scene.getScene('menu') as unknown as { pinButtons: Map<string, Button> }).pinButtons.get(id)!.screenCenter(), VERSIONS[2]));
  await expect.poll(() => page.evaluate(() => (window.__game.registry.get('context') as { profiles: { pinnedPieceIds: string[] } }).profiles.pinnedPieceIds.length)).toBe(0);
  await openCardChoices(page, VERSIONS[2]);
  // its lit numeral takes the song out of the workset whole
  await press(page, await page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { worksetChoices: Map<number, Button> }).worksetChoices.get(2)!.screenCenter()));
  await expect.poll(() => page.evaluate(() => (window.__game.registry.get('context') as { profiles: { worksetIds(n: number): string[] } }).profiles.worksetIds(2).length)).toBe(0);
  expectNoErrors(errors);
});

type Results = { chartId: string; tab: string; versionsView: { show: string; page: number }; versionButtons: Button[]; tabButtons: Map<string, Button> };
const details = (page: Page) => page.evaluate(() => {
  const r = window.__game.scene.getScene('results') as unknown as Results;
  return { id: r.chartId, tab: r.tab, show: r.versionsView.show, tabs: [...r.tabButtons.keys()], buttons: r.versionButtons.map((b) => b.options.label) };
});
const pressTab = async (page: Page, tab: string) => press(page, await page.evaluate((t) => (window.__game.scene.getScene('results') as unknown as Results).tabButtons.get(t)!.screenCenter(), tab));
/** Presses the versions card's button of this name (the `nth` of them) with the real mouse. */
const pressOn = async (page: Page, label: string, nth = 0) => press(page, await page.evaluate(([l, n]) => (window.__game.scene.getScene('results') as unknown as Results).versionButtons.filter((b) => b.options.label === l)[n]!.screenCenter(), [label, nth] as const));

/** Waits until a press no longer counts as the second of a double one on the button that kept the last change. */
const settled = (page: Page) => expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('results') as unknown as { secondPress(): boolean }).secondPress())).toBe(false);

test('ft_1_80.AC8 ft_1_80.AC9 a superuser joins a piece to a song and separates it again, each shown before it is done', async ({ page }) => {
  await page.clock.setFixedTime(E2E_FIXED_TIME).catch(() => undefined);
  const errors = await openGame(page);
  await addVersions(page);
  await makePowerUser(page);
  // one of the three has another title, liker the song's than any title in the book
  await page.evaluate((id) => {
    const { pieces } = window.__game.registry.get('context') as { pieces: { sources: { files: Files }; refresh(): void } };
    const file = pieces.sources.files.find((f) => f.meta.id === id)!;
    file.meta.title = file.chart.title = 'Down the River Song';
    pieces.refresh();
    window.__game.scene.start('menu', {});
  }, VERSIONS[1]);
  await waitForScene(page, 'menu');
  expect(await cards(page)).toEqual([VERSIONS[0]]);
  await showMenuPageWith(page, 'River Song');
  await openDetails(page, VERSIONS[0], 'stats');
  await shot(page, '5-details');
  await pressTab(page, 'versions');
  await expect.poll(async () => (await details(page)).buttons.filter((b) => b === 'River Song').length).toBe(2);
  await shot(page, '6-versions');

  await pressOn(page, 'Join another piece to this song');
  await expect.poll(async () => (await details(page)).buttons[0]).toBe('Down the River Song');
  await shot(page, '7-pick');
  await pressOn(page, 'Down the River Song');
  await expect.poll(async () => (await details(page)).show).toBe('join');
  await shot(page, '8-join');
  // nothing is kept until the tick: the way back leaves two songs
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await details(page)).show).toBe('pick');
  await pressOn(page, 'Down the River Song');
  await expect.poll(async () => (await details(page)).show).toBe('join');
  await pressOn(page, 'Do it');
  await expect.poll(async () => (await details(page)).buttons.filter((b) => b.includes('River')).length).toBe(3);
  await shot(page, '9-joined');
  // one press takes the join back, whatever it brought along
  await pressOn(page, 'Undo');
  await expect.poll(async () => (await details(page)).buttons.filter((b) => b.includes('River')).length).toBe(2);
  await settled(page);
  await pressOn(page, 'Join another piece to this song');
  await expect.poll(async () => (await details(page)).show).toBe('pick');
  await page.keyboard.press('PageDown');
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('results') as unknown as Results).versionsView.page)).toBe(1);
  await page.keyboard.press('PageUp');
  await expect.poll(async () => (await details(page)).buttons[0]).toBe('Down the River Song');
  await pressOn(page, 'Down the River Song');
  await expect.poll(async () => (await details(page)).show).toBe('join');
  await pressOn(page, 'Do it');
  await expect.poll(async () => (await details(page)).buttons.filter((b) => b.includes('River')).length).toBe(3);

  await settled(page);
  // a press on a version turns the screen to it, and Play makes the song open at it
  await pressOn(page, 'Down the River Song');
  await expect.poll(async () => (await details(page)).id).toBe(VERSIONS[1]);
  expect((await details(page)).tab).toBe('stats');
  await shot(page, '11-turned');
  await pressTab(page, 'versions');
  await expect.poll(async () => (await details(page)).buttons.length).toBeGreaterThan(3);
  await settled(page);
  await pressOn(page, 'Make it a song of its own', 1);
  await expect.poll(async () => (await details(page)).show).toBe('apart');
  await shot(page, '10-apart');
  await pressOn(page, 'Do it');
  await expect.poll(async () => (await details(page)).buttons.filter((b) => b.includes('River')).length).toBe(1);

  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await waitForScene(page, 'menu');
  expect(await cards(page)).toEqual([VERSIONS[0]]);
  expectNoErrors(errors);
});

test('ft_1_80.AC11 a student turns between the versions on the details screen and changes none, and a piece with one has no tab', async ({ page }) => {
  const errors = await openGame(page);
  await addVersions(page);
  await showMenuPageWith(page, 'River Song');
  await openDetails(page, VERSIONS[0], 'stats');
  await pressTab(page, 'versions');
  await expect.poll(async () => (await details(page)).buttons).toEqual(['River Song', 'River Song', 'River Song', 'Close']);
  await pressOn(page, 'River Song', 2);
  await expect.poll(async () => (await details(page)).id).toBe(VERSIONS[2]);
  // Play opens this version, and the song opens at it from now on
  await page.evaluate(() => (window.__game.scene.getScene('results') as unknown as { play(): void }).play());
  await waitForScene(page, 'practice');
  expect(await playing(page)).toBe(VERSIONS[2]);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'menu');
  expect(await cards(page)).toEqual([VERSIONS[2]]);
  await page.evaluate(() => { window.__game.scene.start('results', { chartId: 'hot-cross-buns', tab: 'stats' }); });
  await waitForScene(page, 'results');
  expect((await details(page)).tabs).toEqual(['info', 'stats']);
  expectNoErrors(errors);
});

test('ft_1_80.AC12 versions of one title are told apart in the drawers of all pieces and in the teacher\'s lists', async ({ page }) => {
  const errors = await openGame(page);
  await addVersions(page);
  const told = ['8 bars', '4 bars', '35 bars'].map((bars) => new RegExp(`^Riv.* ${bars}$`));
  await page.evaluate(() => {
    window.__game.scene.start('pieces', {});
  });
  await waitForScene(page, 'pieces');
  await page.evaluate(() => {
    const pieces = window.__game.scene.getScene('pieces') as unknown as { drawerOf(title: string): { index: number }; open: number; redraw(): void };
    pieces.open = pieces.drawerOf('River Song').index;
    pieces.redraw();
  });
  await shot(page, '12-drawer');
  expect((await sceneTexts(page, 'pieces')).filter((text) => text.startsWith('River Song,'))).toEqual(told.map((way) => expect.stringMatching(way)));

  await page.evaluate(() => { window.__game.scene.stop('pieces'); window.__game.scene.start('profiles', {}); });
  await waitForScene(page, 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
  await page.evaluate(async (ids) => {
    const { profiles } = window.__game.registry.get('context') as { profiles: { profile: { id: string }; saveCurriculum(id: string, c: unknown): Promise<boolean> } };
    await profiles.saveCurriculum(profiles.profile.id, { base: 50, calendar: [], pieces: ids.map((piece) => ({ piece, deadline: '1998-12-20', priority: 2 })) });
    window.__game.scene.stop('teacher');
    window.__game.scene.start('teacher', { player: profiles.profile.id, view: 'homework' });
  }, VERSIONS);
  await expect.poll(async () => (await sceneTexts(page, 'teacher')).filter((text) => text.startsWith('Riv')).length).toBe(3);
  await shot(page, '13-teacher');
  const names = (await sceneTexts(page, 'teacher')).filter((text) => text.startsWith('Riv'));
  for (const way of told) expect(names.some((name) => way.test(name))).toBe(true);
  expectNoErrors(errors);
});
