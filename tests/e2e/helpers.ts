import { expect, test, type Page } from '@playwright/test';
import { TEST_PLAYER_NAMES } from '../../src/core/progression/repository';
import { QWERTY_OFFSETS } from '../../src/io/mock/QwertyKeyboard';
import { FIXTURE_TIME } from '../../tools/test/fixtureTime';
import { E2E_GPU } from './targetView';

/** The dev-only handles `src/main.ts` puts on `window`. Typed loosely: tests poke at private scene fields on purpose. */
/* eslint-disable @typescript-eslint/no-explicit-any */
interface PhaserScene {
  scene: { key: string };
  [field: string]: any;
}
declare global {
  interface Window {
    __game: {
      scene: { getScenes(active: boolean): PhaserScene[]; getScene(key: string): PhaserScene; start(key: string, data?: unknown): void; stop(key: string): void };
      registry: { get(key: string): any };
      loop: { frame: number; sleep(): void; wake(): void };
      /** The game's own events, such as 'poststep' after every step of the game loop. */
      events: { once(event: string, listener: () => void): void; on(event: string, listener: () => void): void };
      /** Paused while the window is smaller than the laptop's full screen (d105). */
      isPaused: boolean;
      /** The keys of the textures the game holds. */
      textures: { getTextureKeys(): string[] };
    };
    /** `timeStamp` is a DOM time (`performance.now()`), as on a real MIDI event; it defaults to now. */
    __virtualDevice: { press(midi: number, velocity?: number, timeStamp?: number): void; release(midi: number, timeStamp?: number): void } | null;
  }
}

/** The player every test plays as: the first of the test players `?players=test` makes, and the name screenshots show. */
export const E2E_PLAYER: string = TEST_PLAYER_NAMES[0];

/** A fixed moment for screenshot tests, so a picture never shows the day it was made (a date on the score graph). */
export const E2E_FIXED_TIME = FIXTURE_TIME;

/** Fail unless the player on the page is `E2E_PLAYER`, so a screenshot baseline never holds another name. */
export async function expectE2EPlayer(page: Page): Promise<void> {
  const name = await page.evaluate(() => (window.__game.registry.get('context').profiles.profile as { name: string }).name);
  expect(name).toBe(E2E_PLAYER);
}

/** Errors the page reports. Call `expectNoErrors` at the end of a test. */
export interface PageErrors {
  list: string[];
}

/**
 * Opens the game. Tests read the English text (ft_0_18), so the page gets `lang=en` unless `lang` says otherwise: `null`
 * leaves the switch out, so the game opens in its default language (Estonian).
 */
/** One line of music on the screen for the active player (the default is two), for tests about the one-line page. Call it before opening a piece. */
export async function useOneLine(page: Page): Promise<void> {
  await page.evaluate(() => window.__game.registry.get('context').profiles.updateStaffSettings({ lines: 1 }));
}

export async function openGame(page: Page, query = '?device=virtual', lang: 'en' | 'et' | null = 'en', stopAt: 'menu' | 'profiles' = 'menu'): Promise<PageErrors> {
  const errors: PageErrors = { list: [] };
  // The whole browser console goes into the run log of a test that fails (tools/e2e/runLogReporter.ts).
  const info = test.info();
  const consoleLines: string[] = [];
  page.on('pageerror', (e) => {
    errors.list.push(`pageerror: ${e.message}`);
    consoleLines.push(`pageerror: ${e.message}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.list.push(`console: ${m.text()}`);
    consoleLines.push(`${m.type()}: ${m.text().slice(0, 500)}`);
  });
  page.on('close', () => {
    if (info.status !== info.expectedStatus) void info.attach('console', { body: consoleLines.join('\n'), contentType: 'text/plain' });
  });
  const params = new URLSearchParams(query);
  if (lang !== null) params.set('lang', lang);
  // a new piece is learned bar by bar first (ft_1_32); the tests that play whole pieces open them as before, and a test of
  // the learning asks for it with `learn=1`
  if (!params.has('learn')) params.set('learn', '0');
  // a new piece opened in Learn is played once first (ft_1_32 rule 25): only its own tests ask for it, with `hear=1`
  if (!params.has('hear')) params.set('hear', '0');
  // Without a GPU, Chrome copies every frame the game draws on an animation frame back from its software GPU before the page
  // may run anything else, so each step of a save or a load waited a whole frame (about 80 ms; listing the players took 2 s).
  // Stepped on a timer the game draws as many frames and the page stays free between them (`?loop=timer`, src/config.ts).
  if (!E2E_GPU && !params.has('loop')) params.set('loop', 'timer');
  // every page starts with a new player, who would get the first-run intro (ft_1_31): only its own tests ask for it
  if (!params.has('intro')) params.set('intro', '0');
  // a new piece opens on a bare staff, without the new piece card (ft_1_02f.AC8): only its own tests ask for it
  if (!params.has('newcard')) params.set('newcard', '0');
  // the book's first open would fill workset 1 from what a test played and open there (ft_1_65 rule 3): only its own tests ask for it
  if (!params.has('fill')) params.set('fill', '0');
  // awake, Kiur flies about the room (ft_1_66): only his own tests let him, with `kiur=free`
  if (!params.has('kiur')) params.set('kiur', 'abed');
  // on her day the teacher's boat lands on the map before she is in the room (ft_1_27.AC2): only its own test asks for it, with `landing=1`
  if (!params.has('landing')) params.set('landing', '0');
  // a real day may be wet (ft_1_14.AC10), which changes the look, the sounds and who sits by the fire: only its own tests ask for rain
  if (!params.has('weather')) params.set('weather', 'clear');
  // and in a breeze, or a storm on the day the tests run has Kiur speak of it; `wind=day`, `weather=day` for the day's own
  if (!params.has('wind')) params.set('wind', '1');
  for (const own of ['wind', 'weather']) if (params.get(own) === 'day') params.delete(own);
  // some evenings have music that brings a character out, and Kiur speaks of it: only a test that names its day meets them
  if (!params.has('evenings') && !params.has('now')) params.set('evenings', '0');
  // a new install asks for the first player's name (ft_1_07.AC1); the tests start on the four test players instead
  if (!params.has('players')) params.set('players', 'test');
  await page.goto(`/?${params.toString()}`);
  // a bundle built without the dev-only handles would leave every test waiting out its whole time limit: say so at once
  await page.waitForFunction(() => window.__game !== undefined, null, { timeout: 30_000 })
    .catch(() => { throw new Error('the page has no window.__game: the server serves no development build (playwright.config.ts SERVER_COMMAND)'); });
  // Ready means the piano has loaded and, unless autoplay drives the game, the main menu (who is playing) is on screen. With
  // `?autoplay=1` the director may leave the menu before the piano has loaded, so waiting for both at one moment could hang.
  await page.waitForFunction(() => {
    const g = window.__game;
    if (!g || g.registry.get('context')?.audio?.piano?.loaded !== true) return false;
    return new URLSearchParams(location.search).get('autoplay') === '1'
      || g.scene.getScenes(true).some((s) => (s.scene.key === 'profiles' || s.scene.key === 'menu') && (s as unknown as { loading?: boolean }).loading !== true);
  });
  // The main menu is where a page starts now. Most tests want the piece list, so they get there through the player's room.
  if (stopAt === 'menu' && (await activeScenes(page)).includes('profiles')) await toPieceList(page);
  return errors;
}

/**
 * After the last note of a piece: the piece loops (ft_1_12), so wait until the pass's score shows past the last bar, then
 * leave with Escape as a player would and wait for the score screen. Returns at once when the score screen is already up.
 */
export async function toScoreScreen(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const g = window.__game;
    const active = g.scene.getScenes(true).map((s) => s.scene.key);
    if (active.includes('results')) return true;
    // on a slow machine the piece has started again by now: its pass is among `passes` then
    const practice = g.scene.getScene('practice') as unknown as { pendingPass: unknown; passes: unknown[] };
    return active.includes('practice') && (practice.pendingPass !== null || practice.passes.length > 0);
  });
  if (!(await activeScenes(page)).includes('results')) await page.keyboard.press('Escape');
  await waitForScene(page, 'results');
}

/** In the room, press the piano and wait for the piece list: one press, as the room keeps a press over its own redraws. */
export async function openRoomPiano(page: Page): Promise<void> {
  await clickButton(page, 'profile', 0);
  await waitForScene(page, 'menu');
}

/** From the main menu, through the first player's room, to the piano: the piece list. */
export async function toPieceList(page: Page): Promise<void> {
  await waitForScene(page, 'profiles');
  await clickButton(page, 'profiles', 0); // the first player
  await waitForScene(page, 'profile');
  await openRoomPiano(page);
}

/**
 * The index of the button with this label on a scene shown now, or soon after (`BUTTON_COMES_MS`); -1 when it does not come.
 * A label that is not on the screen may be an option
 * of the bubble (ft_1_20, d282): the bubble is opened from More (as a player would press it) and its options are looked at too.
 */
export async function sceneButton(page: Page, sceneKey: string, label: string): Promise<number> {
  // a cell keeps its whole word in its tooltip too, so the label and tooltip count
  const find = () => page.evaluate(
    ({ key, text }) => (window.__game.scene.getScene(key).buttons as { objects: { text?: string }[]; options: { label: string; tooltip?: string } }[])
      .findIndex((b) => b.objects.some((o) => o.text === text) || b.options.label === text || b.options.tooltip === text),
    { key: sceneKey, text: label },
  );
  const found = await find();
  if (found >= 0) return found;
  // the teacher's tools stand on the toolbar of her three pages (ft_1_26.AC12): open each of them in turn
  if (sceneKey === 'teacher') {
    for (const view of ['week', 'homework', 'setup'] as const) {
      await page.evaluate((v) => {
        const scene = window.__game.scene.getScene('teacher') as unknown as { player: string; scene: { restart(data: object): void } };
        scene.scene.restart({ player: scene.player, view: v });
      }, view);
      await waitForScene(page, 'teacher');
      await page.waitForFunction((v) => {
        const scene = window.__game.scene.getScene('teacher') as unknown as { view: string; curriculum: unknown; failed: boolean };
        return scene.view === v && (scene.curriculum !== null || scene.failed);
      }, view);
      const there = await find();
      if (there >= 0) return there;
    }
    return -1;
  }
  // the preferences are on the settings bar (ft_1_20.AC31): open each of its buttons in turn
  const set = await inSettings(page, sceneKey, label);
  if (set >= 0) return set;
  const opened = await openBubbleFromMore(page, sceneKey);
  // a screen that reads a save first draws its buttons a moment after it opens
  if (!opened) return comesLater(page, find);
  const inRing = await find();
  if (inRing >= 0) return inRing;
  // the rare options of a ring are grouped under one slot (d282): open each group in turn
  for (const group of BUBBLE_GROUPS) {
    const slot = await lastButton(page, sceneKey, group);
    if (slot < 0) continue;
    await clickButton(page, sceneKey, slot);
    const inside = await find();
    if (inside >= 0) return inside;
  }
  return -1;
}

/** How long a button may take to come on a slow machine before a test is told that it is not there (ms). */
const BUTTON_COMES_MS = 1500;

/** The index `find` gives once it finds something, or -1 when nothing has come in `BUTTON_COMES_MS`. */
async function comesLater(page: Page, find: () => Promise<number>): Promise<number> {
  const until = Date.now() + BUTTON_COMES_MS;
  for (let found = await find(); ; found = await find()) {
    if (found >= 0 || Date.now() > until) return found;
    await page.waitForTimeout(50);
  }
}

/** The first piece the teacher's page offers to add: the pieces are read from the player's save, and written in her register (d145). */
export const firstPieceOffered = (page: Page) => comesLater(page, () => page.evaluate(() => (window.__game.scene.getScene('teacherPiece').buttons as { options: { look?: string } }[]).findIndex((b) => b.options.look === 'ink')));

/** The last button `label` on the scene, opening the open bubble's groups in turn when it is not shown (d282); -1 when it is nowhere. */
async function inGroups(page: Page, key: string, label: string): Promise<number> {
  const shown = await lastButton(page, key, label);
  if (shown >= 0) return shown;
  for (const group of BUBBLE_GROUPS) {
    const slot = await lastButton(page, key, group);
    if (slot < 0) continue;
    await clickButton(page, key, slot);
    const inside = await lastButton(page, key, label);
    if (inside >= 0) return inside;
  }
  return -1;
}

/** The button a character is pressed by: others on the scene are "???" too. */
export const pressOf = (page: Page, scene: string, id: string) => page.evaluate(([s, who]) => {
  const { buttons, presses } = window.__game.scene.getScene(s) as unknown as { buttons: object[]; presses: Map<string, object> };
  return buttons.indexOf(presses.get(who)!);
}, [scene, id] as const);

/** The names of the bubble's group slots (d282): the practice ring's rare tools. */
const BUBBLE_GROUPS = ['Tools'];

/** The index of the last button with this word, label or tooltip on a scene (an open menu's choices come after the screen's buttons), or -1. */
export function lastButton(page: Page, sceneKey: string, label: string): Promise<number> {
  return page.evaluate(({ key, text }) => {
    const buttons = window.__game.scene.getScene(key).buttons as { objects: { text?: string }[]; options: { label: string; tooltip?: string } }[];
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i]!;
      if (b.objects.some((o) => o.text === text) || b.options.label === text || b.options.tooltip === text) return i;
    }
    return -1;
  }, { key: sceneKey, text: label });
}

/** Press a strip cell or bubble option with choices (`cell`), then its choice `choice` (ft_1_20.AC20), as a player would. */
export async function pickChoice(page: Page, sceneKey: string, cell: string, choice: string): Promise<void> {
  // a choice before may have started the screen again: wait for the cell
  await waitForScene(page, sceneKey);
  await expect.poll(() => lastButton(page, sceneKey, cell), cell).toBeGreaterThanOrEqual(0);
  await clickButton(page, sceneKey, await sceneButton(page, sceneKey, cell));
  await expect.poll(() => lastButton(page, sceneKey, choice), choice).toBeGreaterThanOrEqual(0);
  await clickButton(page, sceneKey, await lastButton(page, sceneKey, choice));
}

/** Press More on the scene's strip, as a player would, when it has one; true when the bubble opened. */
export async function openBubbleFromMore(page: Page, sceneKey: string): Promise<boolean> {
  if (await bubbleOpen(page, sceneKey)) return true;
  const more = await page.evaluate(
    (key) => (window.__game.scene.getScene(key).buttons as { options: { label: string } }[]).findIndex((b) => b.options.label === 'More' || b.options.label === 'Veel'),
    sceneKey,
  );
  if (more < 0) return false;
  await clickButton(page, sceneKey, more);
  // the bubble opens a frame or more after the press: on a slow machine it is not there yet
  const until = Date.now() + 5_000;
  while (!(await bubbleOpen(page, sceneKey))) {
    if (Date.now() > until) return false;
    await page.waitForTimeout(50);
  }
  return true;
}

/** Open the scene's bubble from More when it is shut (ft_1_20, d282). */
export async function openBubble(page: Page, key: string): Promise<void> {
  expect(await openBubbleFromMore(page, key), `the bubble of ${key}`).toBe(true);
}

/** Press the bubble's option `label` on scene `key`, opening the bubble with More first when it is shut. */
export async function pressInBubble(page: Page, key: string, label: string): Promise<void> {
  await openBubble(page, key);
  const index = await inGroups(page, key, label);
  expect(index, `an option ${label} in the bubble`).toBeGreaterThanOrEqual(0);
  await clickButton(page, key, index);
}

/**
 * The index of the button `label` (its word, label or tooltip) on scene `key`, reaching into the bubble when it is not on
 * the screen (ft_1_20, d282): an open bubble that lacks it is closed with Esc first; then the bubble is opened with More.
 * -1 when it is nowhere.
 */
export async function reachButton(page: Page, key: string, label: string): Promise<number> {
  const index = await lastButton(page, key, label);
  if (index >= 0) return index;
  await closeBubble(page, key);
  const again = await lastButton(page, key, label);
  if (again >= 0) return again;
  const set = await inSettings(page, key, label);
  if (set >= 0) return set;
  return (await openBubbleFromMore(page, key)) ? inGroups(page, key, label) : -1;
}

/** Which of the settings bar's buttons stands open (ft_1_20.AC31), by its place on the bar, or null. */
export function settingOpen(page: Page, sceneKey: string): Promise<number | null> {
  return page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { settingIsOpen: number | null }).settingIsOpen, sceneKey);
}

/** The settings bar's buttons on scene `key` (ft_1_20.AC31), as indices in `buttons`, left to right. */
export function settingButtons(page: Page, key: string): Promise<number[]> {
  return page.evaluate((k) => {
    const scene = window.__game.scene.getScene(k) as unknown as { buttons: unknown[]; settingCells: { button: unknown }[] };
    return scene.settingCells.map((c) => scene.buttons.indexOf(c.button));
  }, key);
}

/**
 * The index of `label` among the choices of the settings bar's buttons (ft_1_20.AC31), opening each in turn as a player
 * would; the last opened is closed with Esc when none has it. -1 when none has it.
 */
async function inSettings(page: Page, key: string, label: string): Promise<number> {
  // another menu open (a strip cell's choices) is left as it is: a press on the bar would only close it
  const otherMenu = await page.evaluate((k) => { const s = window.__game.scene.getScene(k) as unknown as { menuOpen: boolean; settingIsOpen: number | null }; return s.menuOpen && s.settingIsOpen === null; }, key);
  if (otherMenu) return -1;
  // a column left open is closed first, so a press on its button opens rather than steps or closes it
  if ((await settingOpen(page, key)) !== null) {
    await page.keyboard.press('Escape');
    await expect.poll(() => settingOpen(page, key)).toBeNull();
  }
  const count = (await settingButtons(page, key)).length;
  // a plain switch (practice's key light) has no choices: a press would only flip it
  const opens = await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { settingCells: { item: { menu?: unknown } }[] }).settingCells.map((c) => c.item.menu !== undefined), key);
  for (let i = 0; i < count; i++) {
    const cell = (await settingButtons(page, key))[i]!;
    if (cell < 0 || !opens[i]) continue;
    await clickButton(page, key, cell);
    await expect.poll(() => settingOpen(page, key)).toBe(i);
    const inside = await lastButton(page, key, label);
    if (inside >= 0) return inside;
    await page.keyboard.press('Escape');
    await expect.poll(() => settingOpen(page, key)).toBeNull();
  }
  return -1;
}

/** Whether the scene's bubble is open (ft_1_20, d282). */
export function bubbleOpen(page: Page, sceneKey: string): Promise<boolean> {
  return page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { bubbleIsOpen: boolean }).bubbleIsOpen, sceneKey);
}

/** Close the scene's bubble with Escape when it is open, as a player would; nothing otherwise. */
export async function closeBubble(page: Page, sceneKey: string): Promise<void> {
  if (!(await bubbleOpen(page, sceneKey))) return;
  await page.keyboard.press('Escape');
  await expect.poll(() => bubbleOpen(page, sceneKey)).toBe(false);
}

/**
 * In the player's room: press the stand, which opens its panel of trainers (ft_1_08.AC11), then the picture named `name`
 * ("Note names", "Ear training"), which opens its trainer.
 */
export async function openFromStand(page: Page, name: string): Promise<void> {
  await pressInPanel(page, 'profile', 'Exercises', name);
}

/**
 * Press `opener`, which opens a panel of choices (the stand, the backpack), then the choice named `name`. A screen draws itself
 * again as its save is read, which closes a panel opened just before, and a line of Kiur's can take the first press: the opener
 * is pressed again until its panel stays open.
 */
export async function pressInPanel(page: Page, sceneKey: string, opener: string, name: string): Promise<void> {
  await expect(async () => {
    // a first look, which does not wait: the panel is shut nearly every time
    if ((await lastButton(page, sceneKey, name)) < 0) await clickButton(page, sceneKey, await sceneButton(page, sceneKey, opener));
    await expect.poll(() => sceneButton(page, sceneKey, name), { timeout: 2_000 }).toBeGreaterThanOrEqual(0);
  }).toPass();
  await clickButton(page, sceneKey, await sceneButton(page, sceneKey, name));
}

/** From the piece list: the toolbar's Back goes to the player's room, and the room's Back to the main menu (d088). */
export async function goToMainMenu(page: Page): Promise<void> {
  await clickButton(page, 'menu', await menuButton(page, 'Back'));
  await waitForScene(page, 'profile');
  await leaveRoom(page);
}

/** The room's corner Back, then Yes to its question (Change player?): the main menu. */
export async function leaveRoom(page: Page): Promise<void> {
  // a line of Kiur's (a curriculum piece's advice) can open as the room is read and take the first Back, and while it is
  // read the corner shows no Back: Escape closes it, then Back asks
  for (let tries = 0; tries < 4 && (await lastButton(page, 'profile', 'Yes')) < 0; tries++) {
    const back = await sceneButton(page, 'profile', 'Change player');
    if (back >= 0) await clickButton(page, 'profile', back);
    else await page.keyboard.press('Escape');
    await expect.poll(() => sceneButton(page, 'profile', 'Yes'), { timeout: 2000 }).toBeGreaterThanOrEqual(0).catch(() => undefined);
  }
  await expect.poll(() => sceneButton(page, 'profile', 'Yes')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Yes'));
  await waitForScene(page, 'profiles');
}

/** The key of the scene shown now (the first running one). */
export function activeScene(page: Page): Promise<string> {
  return page.evaluate(() => window.__game.scene.getScenes(true)[0]!.scene.key);
}

/** Press one of the toolbar's global buttons on the screen shown now (d088), with a real click. */
export async function clickToolbar(page: Page, which: 'back' | 'settings' | 'keys'): Promise<void> {
  const key = await activeScene(page);
  // found and measured in one step: a screen drawn again in between (the room, as its documents are read) has other indices
  const at = await page.evaluate(({ k, w }) => {
    const scene = window.__game.scene.getScene(k) as unknown as { toolbarButtons: Record<string, { screenCenter(): { x: number; y: number } } | null> };
    const center = scene.toolbarButtons[w]?.screenCenter();
    const canvas = document.querySelector('canvas')!, rect = canvas.getBoundingClientRect();
    return center ? { x: rect.left + (center.x / canvas.width) * rect.width, y: rect.top + (center.y / canvas.height) * rect.height } : null;
  }, { k: key, w: which });
  if (!at) throw new Error(`No ${which} on the toolbar of ${key}`);
  const frame = await page.evaluate(() => window.__game.loop.frame);
  await page.mouse.click(at.x, at.y);
  await page.waitForFunction((f) => window.__game.loop.frame >= f + 2, frame);
}

/**
 * The index in `buttons` of the band's action `n` on scene `key` (ft_1_20: its cells in order, 0 the first): the score
 * screen's play again (0) and back to the pieces (1), a trainer's step or loop. The door and the gear are not actions.
 */
export async function bandAction(page: Page, key: string, n: number): Promise<number> {
  await page.waitForFunction(({ k, i }) => (window.__game.scene.getScene(k) as unknown as { toolbarButtons: { items: unknown[] } }).toolbarButtons.items.length > i, { k: key, i: n });
  return page.evaluate(({ k, i }) => {
    const scene = window.__game.scene.getScene(k) as unknown as { buttons: unknown[]; toolbarButtons: { items: unknown[] } };
    return scene.buttons.indexOf(scene.toolbarButtons.items[i]);
  }, { k: key, i: n });
}

/** Open the settings screen from the screen shown now with the toolbar's gear (it holds the on-screen keyboard's switch, d099). */
export async function openSettings(page: Page): Promise<void> {
  await clickToolbar(page, 'settings');
  await waitForScene(page, 'settings');
}

/** Chrome says this on machines whose audio device is busy or missing; it is not a fault of the game (see CLAUDE.md). */
const KNOWN_NOISE = /AudioContext encountered an error from the audio device/;

/**
 * A write of the errands book that met another write answers 409, and the home client reads the book again and retries
 * (`homeClient.change`): by design, not a fault. Chrome still logs the refused request. The book is the one file of the
 * local server that tests running side by side share (each room writes its player's week into it).
 */
const BOOK_RETRY = /the server responded with a status of 409 \(Conflict\)/;

/** The errors of a page that are faults of the game: `list` without Chrome's known noise and the book's retried writes. */
export function realPageErrors(list: readonly string[]): string[] {
  return list.filter((message) => !KNOWN_NOISE.test(message) && !BOOK_RETRY.test(message));
}

export function expectNoErrors(errors: PageErrors): void {
  const real = realPageErrors(errors.list);
  expect(real, real.join('\n')).toEqual([]);
}

export async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key));
}

/**
 * Waits until the scene `key` runs and its painted picture has loaded (`loading`, d143): its buttons are then all there. The
 * room's are once the piece on its map is read (`held`): a button counted before that would be another one after it.
 */
export async function waitForScene(page: Page, key: string): Promise<void> {
  await page.waitForFunction((k) => window.__game.scene.getScenes(true).some((s) => {
    const { loading, held } = s as unknown as { loading?: boolean; held?: unknown };
    return s.scene.key === k && loading !== true && (k !== 'profile' || held !== undefined);
  }), key);
}

/**
 * All visible texts of a scene: how tests read the canvas without screenshots. Pixel-art texts (`PixelText`, which keep
 * their string in `text`) and plain Phaser texts, also inside containers such as the pixel scenes' root.
 */
export async function sceneTexts(page: Page, key: string): Promise<string[]> {
  return page.evaluate((k) => {
    type Node = { type: string; text?: string; pixelText?: boolean; sharpText?: boolean; visible: boolean; list?: Node[] };
    const found: string[] = [];
    const visit = (nodes: Node[]) => {
      for (const o of nodes) {
        // the "?" of the help stands in every screen's corner and is none of the screen's words (ft_1_97)
        if (!o.visible || o === sign) continue;
        if ((o.type === 'Text' || o.pixelText === true || o.sharpText === true) && typeof o.text === 'string') found.push(o.text);
        // a sharp text (d338) is one text, its runs inside it are not read again; one drawn as a picture (a mark chip) is not read at all
        if (o.type === 'Container' && o.list && o.sharpText === undefined) visit(o.list);
      }
    };
    const scene = window.__game.scene.getScene(k), sign = (scene as unknown as { helpButton?: { label: Node } | null }).helpButton?.label;
    visit(scene.children.list as Node[]);
    return found;
  }, key);
}

/** Waits till the scene has painted every display lettering picture it queued (one a frame, `PixelScene.lettering`). */
export async function letteringPainted(page: Page, key: string): Promise<void> {
  await page.waitForFunction((k) => (window.__game.scene.getScene(k) as unknown as { letteringPending: number }).letteringPending === 0, key);
}

/** The texts a scene writes in the display lettering (d321, `LetteringText`), as written (a long one cut), once all are painted. */
export async function letteredTexts(page: Page, key: string): Promise<string[]> {
  await letteringPainted(page, key);
  return page.evaluate((k) => (window.__game.scene.getScene(k).root.list as { lettering?: boolean; visible: boolean; text: string }[]).filter((o) => o.lettering === true && o.visible).map((o) => o.text), key);
}

/**
 * The scene's writing that is out of place (ft_1_20 rule 3, the open book): a text under the Back or Settings box in the top
 * corners, or a text on the open book (`bookShown`) that is not inside one of its pages, clear of the cover, the torn edge
 * and the gutter (the band under the main area aside). Empty when all is in place. Texts in the scene's root, in its layout cells.
 */
export function misplacedWriting(page: Page, key: string): Promise<string[]> {
  return page.evaluate((k) => {
    type Box = { left: number; top: number; right: number; bottom: number };
    type Rect = { x: number; y: number; w: number; h: number };
    type Text = { pixelText?: boolean; sharpText?: boolean; visible: boolean; text: string; x: number; y: number; scaleX: number; scaleY: number; letterBox: Box };
    type Button = { objects: unknown[]; box: { x: number; y: number; width: number; height: number } } | null;
    const scene = window.__game.scene.getScene(k) as unknown as { root: { list: Text[] }; toolbarButtons: { back: Button; settings: Button }; bookShown: { book: Rect; pages: Rect[] } | null; mainRows: number };
    const hit = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const inside = (a: Box, r: Rect) => a.left >= r.x && a.top >= r.y && a.right <= r.x + r.w && a.bottom <= r.y + r.h;
    const boxOf = (r: Rect): Box => ({ left: r.x, top: r.y, right: r.x + r.w, bottom: r.y + r.h });
    const corners = [scene.toolbarButtons.back, scene.toolbarButtons.settings].filter((b): b is NonNullable<Button> => b !== null);
    const own = new Set(corners.flatMap((b) => b.objects));
    const out: string[] = [];
    for (const o of scene.root.list) {
      if ((o.pixelText !== true && o.sharpText !== true) || !o.visible || o.text.trim() === '' || own.has(o)) continue;
      const box = { left: o.x + o.letterBox.left * o.scaleX, top: o.y + o.letterBox.top * o.scaleY, right: o.x + o.letterBox.right * o.scaleX, bottom: o.y + o.letterBox.bottom * o.scaleY };
      for (const c of corners) if (hit(box, { left: c.box.x, top: c.box.y, right: c.box.x + c.box.width, bottom: c.box.y + c.box.height })) out.push(`"${o.text}" under a corner box`);
      // the band's cells under the main area lie over the book's foot, not on it
      const book = scene.bookShown;
      if (book && box.top < scene.mainRows && hit(box, boxOf(book.book)) && !book.pages.some((p) => inside(box, p))) out.push(`"${o.text}" off the book's pages`);
    }
    return out;
  }, key);
}

/**
 * What a scene says: its visible texts and, after them, every button's word and tooltip (a picture's word is hidden). Under the band (ft_1_20) a cell or item says
 * its state in its tooltip bubble (the piano's name, the BPM, the section), not in a line of text.
 */
export async function sceneWords(page: Page, key: string): Promise<string[]> {
  const tips = await page.evaluate((k) => (window.__game.scene.getScene(k).buttons as { options: { label: string; tooltip?: string } }[]).flatMap((b) => [b.options.label, ...(b.options.tooltip ? [b.options.tooltip] : [])]), key);
  return [...(await sceneTexts(page, key)), ...tips];
}

/**
 * Click a button of a scene (`buttons[index]`) with the real mouse, at its on-screen position. Phaser handles the click on
 * its next frame, so this waits two frames: whatever the test reads next already shows the click's effect.
 */
/**
 * Waits until a frame has drawn the button: a press finds only what was drawn last, so before its first frame it goes to what
 * lies beneath (a bubble's choice pressed at once hits the staff). Two frames at most, for a button that is never drawn.
 */
async function buttonDrawn(page: Page, sceneKey: string, index: number): Promise<void> {
  await page.evaluate(({ key, i }) => new Promise<void>((done) => {
    const game = window.__game, first = game.loop.frame;
    const look = () => {
      const scene = game.scene.getScene(key) as unknown as { buttons: { panel: object }[]; cameras: { main?: { renderList: object[] } } };
      const button = scene.buttons[i];
      if (!button || scene.cameras.main?.renderList.includes(button.panel) || game.loop.frame > first + 1) return done();
      game.events.once('postrender', look);
    };
    look();
  }), { key: sceneKey, i: index });
}

/**
 * The middle of a scene's button on the page, for the real mouse: the canvas starts below the toolbar. The button has been drawn by
 * then: a pointer moved onto one that was not would light nothing until it moves again.
 */
export async function buttonPoint(page: Page, sceneKey: string, index: number): Promise<{ x: number; y: number }> {
  await buttonDrawn(page, sceneKey, index);
  return page.evaluate(
    ({ key, i }) => {
      const scene = window.__game.scene.getScene(key);
      // a missing button says so (a label not found gives -1; a screen drawn again meanwhile can have fewer buttons)
      if (!scene.buttons[i]) throw new Error(`no button ${i} on ${key}: ${scene.buttons.length} buttons`);
      const center = scene.buttons[i].screenCenter() as { x: number; y: number };
      // where people stand before one another or before a thing, as the day has it, a player presses the part of it that shows
      const { presses, flames, root } = scene as unknown as { flames?: { area: { x: number; y: number; w: number; h: number } } | null; presses?: Map<string, { rect: { x: number; y: number; width: number; height: number } }>; root?: { scaleX: number } };
      const people = [...(presses instanceof Map ? presses.values() : [])], button = scene.buttons[i] as unknown as (typeof people)[number], own = button.rect;
      if (people.length > 0 && root) {
        const fire = flames && people.includes(button) ? [{ x: flames.area.x, y: flames.area.y, width: flames.area.w, height: flames.area.h }] : [];
        const others = [...people.filter((b) => b !== button).map((b) => b.rect), ...fire], middle = { x: own.x + own.width / 2, y: own.y + own.height / 2 };
        const free = [0, -0.35, 0.35, -0.2, 0.2].flatMap((v) => [0, -0.15, 0.15, -0.3, 0.3, -0.42, 0.42].map((h) => ({ x: middle.x + h * own.width, y: middle.y + v * own.height })))
          .find((at) => others.every((o) => at.x < o.x - 1 || at.x > o.x + o.width + 1 || at.y < o.y - 1 || at.y > o.y + o.height + 1));
        if (free) {
          center.x += (free.x - middle.x) * root.scaleX;
          center.y += (free.y - middle.y) * root.scaleX;
        }
      }
      const canvas = document.querySelector('canvas')!;
      const rect = canvas.getBoundingClientRect();
      return { x: rect.left + (center.x / canvas.width) * rect.width, y: rect.top + (center.y / canvas.height) * rect.height };
    },
    { key: sceneKey, i: index },
  );
}

/**
 * The index in `buttons` of one of the tools of the piece book (its order, 'All pieces', 'Songs') or of its songs list, after the pointer has been put on the tools
 * bookmark at the top of the book's left margin so that it draws its drawer out: until then the buttons are shut and take no press.
 */
export async function bookTool(page: Page, label: string, sceneKey: 'menu' | 'songs' = 'menu'): Promise<number> {
  const index = await sceneButton(page, sceneKey, label);
  const handle = await page.evaluate(({ i, key }) => {
    const scene = window.__game.scene.getScene(key) as unknown as { buttons: { rect: { x: number; y: number; width: number; height: number }; screenCenter(): { x: number; y: number } }[]; root: { scaleX: number } };
    const canvas = document.querySelector('canvas')!;
    const r = canvas.getBoundingClientRect();
    const k = scene.root.scaleX * r.width / canvas.width;
    const b = scene.buttons[i]!, c = b.screenCenter();
    // the handle's middle is 13 cells in, on the tool's row
    return { x: r.left + (c.x / canvas.width) * r.width - (b.rect.x + b.rect.width / 2 - 13) * k, y: r.top + (c.y / canvas.height) * r.height };
  }, { i: index, key: sceneKey });
  await page.mouse.move(handle.x, handle.y);
  await expect.poll(() => page.evaluate(({ i, key }) => (window.__game.scene.getScene(key) as unknown as { buttons: { objects: { visible: boolean }[] }[] }).buttons[i]!.objects[0]!.visible, { i: index, key: sceneKey })).toBe(true);
  // a press finds only what was drawn last: before the drawer's first frame it would go to the card beneath
  await letGameRun(page, 2);
  return index;
}

export async function clickButton(page: Page, sceneKey: string, index: number): Promise<void> {
  const point = await buttonPoint(page, sceneKey, index);
  const frame = await page.evaluate(() => window.__game.loop.frame);
  await page.mouse.click(point.x, point.y);
  await page.waitForFunction((f) => window.__game.loop.frame >= f + 2, frame);
}

/** The strip's tempo button on practice (ft_1_20.AC33), by the percent it shows, as an index in `buttons`. */
export async function tempoButton(page: Page): Promise<number> {
  const find = () => page.evaluate(() => (window.__game.scene.getScene('practice').buttons as { labelText: string }[]).findIndex((b) => /^\d+%$/.test(b.labelText)));
  await expect.poll(find).toBeGreaterThanOrEqual(0);
  return find();
}

/** One step of practice's tempo with the wheel over its button; back once the screen plays at the new percent. */
export async function stepTempo(page: Page, direction: 1 | -1): Promise<void> {
  const percent = () => page.evaluate(() => window.__game.scene.getScene('practice').percent as number);
  const before = await percent(), at = await buttonPoint(page, 'practice', await tempoButton(page));
  await page.mouse.move(at.x, at.y);
  await page.mouse.wheel(0, -100 * direction);
  await expect.poll(percent).toBe(before + 10 * direction);
  await waitForScene(page, 'practice');
}

/**
 * Presses the button with this label. A screen that reads its saves draws itself again meanwhile, and a button more puts
 * every later one at another index: the point is taken only when the label is still at the same index after it.
 */
export async function pressButton(page: Page, sceneKey: string, label: string): Promise<void> {
  await expect(async () => {
    const index = await sceneButton(page, sceneKey, label), point = await buttonPoint(page, sceneKey, index);
    expect(await sceneButton(page, sceneKey, label)).toBe(index);
    await page.mouse.click(point.x, point.y);
  }).toPass();
}

/**
 * Click a button whose press saves something and then draws the screen again (a setting, the note naming), and wait until the screen
 * is drawn again. Such a screen redraws only once the save has finished, which can take longer than a couple of frames on a slow
 * machine (a cloud container, CI), so reading its buttons right after `clickButton` would find the old ones.
 */
export async function clickAndRedraw(page: Page, sceneKey: string, index: number): Promise<void> {
  await page.evaluate((k) => {
    for (const b of window.__game.scene.getScene(k).buttons as { beforeRedraw?: boolean }[]) b.beforeRedraw = true;
  }, sceneKey);
  await clickButton(page, sceneKey, index);
  await page.waitForFunction(
    (k) => (window.__game.scene.getScene(k).buttons as { beforeRedraw?: boolean }[]).every((b) => b.beforeRedraw !== true),
    sceneKey,
  );
}

/** The computer-keyboard key (physical code) that plays `midi` when the Z key is `base` (middle C by default). */
export function codeForMidi(midi: number, base = 60): string {
  const entry = Object.entries(QWERTY_OFFSETS).find(([, offset]) => base + offset === midi);
  if (!entry) throw new Error(`No computer key plays MIDI ${midi} with the base ${base}`);
  return entry[0];
}

/** Play notes with the computer keyboard (the mock keyboard). */
export async function playWithKeys(page: Page, midis: number[]): Promise<void> {
  for (const midi of midis) await page.keyboard.press(codeForMidi(midi));
}

/**
 * Play steps of a two-hand piece with the computer keyboard moved one octave down (Z = C3), so the left hand's
 * C3..G3 are on the lower row and the right hand's C4..G4 on the upper row. A step is the keys that go together.
 */
export async function playStepsWithKeys(page: Page, steps: number[][]): Promise<void> {
  await page.keyboard.press('ArrowLeft');
  for (const step of steps) {
    for (const midi of step) await page.keyboard.down(codeForMidi(midi, 48));
    for (const midi of step) await page.keyboard.up(codeForMidi(midi, 48));
  }
}

/**
 * Play steps through the virtual EZ-220's MIDI bytes. `gapMs` 0 presses all keys of a step at the same instant (hands
 * together); a gap longer than the judge's 300 ms window plays one key, waits, then the next (hands apart).
 */
export async function playStepsWithVirtualPiano(page: Page, steps: number[][], gapMs = 0): Promise<void> {
  const press = (keys: number[]) =>
    page.evaluate((notes) => {
      for (const m of notes) window.__virtualDevice!.press(m, 80);
      for (const m of notes) window.__virtualDevice!.release(m);
    }, keys);
  for (const step of steps) {
    if (gapMs === 0) await press(step);
    else {
      for (const [k, midi] of step.entries()) {
        if (k > 0) await page.waitForTimeout(gapMs);
        await press([midi]);
      }
    }
  }
}

/** Play notes through the virtual EZ-220's MIDI bytes and the real Web MIDI wrapper. */
export async function playWithVirtualPiano(page: Page, midis: number[]): Promise<void> {
  await page.evaluate((notes) => {
    for (const midi of notes) {
      window.__virtualDevice!.press(midi, 80);
      window.__virtualDevice!.release(midi);
    }
  }, midis);
}

/** Each key at its written time on the clock that runs in the scene `key` (its session's transport): those of one tick together. A key carries that time, so a busy machine does not make it late. */
export async function playOnTheClock(page: Page, key: string, notes: readonly { readonly midi: number; readonly tick: number }[]): Promise<void> {
  await page.evaluate(({ scene, due }) => new Promise<void>((done) => {
    const left = [...due].sort((a, b) => a.tick - b.tick);
    const step = () => {
      const { session, playSession } = window.__game.scene.getScene(scene) as unknown as Record<'session' | 'playSession', { transport?: { timeOfTick(tick: number): number | null } | null } | null | undefined>;
      const transport = session?.transport ?? playSession?.transport; // the practice screen's own `session` is its score so far
      const { clock } = window.__game.registry.get('context').audio, now = clock.nowMs();
      while (left.length > 0 && (transport?.timeOfTick(left[0]!.tick) ?? Infinity) <= now) {
        const { midi, tick } = left.shift()!, at = clock.toDomTime(transport!.timeOfTick(tick)!);
        window.__virtualDevice!.press(midi, 80, at);
        window.__virtualDevice!.release(midi, at);
      }
      if (left.length === 0) done();
      else setTimeout(step, 5);
    };
    step();
  }), { scene: key, due: notes });
}

/**
 * The notes in Wait mode at `quarterMs` a quarter, each with exactly its own time (synthetic MIDI events: a slow frame of the test
 * machine is not the student's unevenness); `off` moves a note by so many quarters, by its place in the tune. The first comes
 * after a moment: the key that ended the round before, pressed again at once, is taken for one press sent twice (`PRESS_RULES.doubleMs`).
 */
export async function playAtPace(page: Page, notes: readonly { readonly midi: number; readonly tick: number }[], quarterMs: number, off: Readonly<Record<number, number>> = {}): Promise<void> {
  await page.evaluate(({ due, ms }) => new Promise<void>((done) => {
    const { keyboard, audio } = window.__game.registry.get('context') as unknown as { keyboard: { notes: { emit(e: object): void } }; audio: { clock: { nowMs(): number } } };
    const from = audio.clock.nowMs() + 100, left = [...due].sort((a, b) => a.at - b.at);
    const step = () => {
      while (left.length > 0 && from + left[0]!.at * ms <= audio.clock.nowMs()) {
        const { midi, at } = left.shift()!, timeMs = from + at * ms;
        keyboard.notes.emit({ kind: 'on', midi, velocity: 80, timeMs, source: 'midi' });
        keyboard.notes.emit({ kind: 'off', midi, velocity: 0, timeMs: timeMs + 40, source: 'midi' });
      }
      if (left.length === 0) done();
      else setTimeout(step, 5);
    };
    step();
  }), { due: notes.map(({ midi, tick }, i) => ({ midi, at: tick / 480 + (off[i] ?? 0) })), ms: quarterMs });
}

export type HeldNote = { midi: number; tick: number; dur: number };
/** The shortest note of `playHeld` (ms): the touch judge takes a note of 150 ms or less for a slip (`TOUCH_RULES.slipMs`). */
const SHORTEST_HELD_MS = 200;
/** Each note at 400 ms a quarter, slower where the tune drawn has notes too short to be judged at that pace; its key held for `share` of its length. */
export const playHeld = (page: Page, notes: readonly HeldNote[], share: (i: number) => number) => {
  const msPerTick = Math.max(400 / 480, SHORTEST_HELD_MS / Math.min(...notes.map(({ dur }) => dur)));
  return page.evaluate((keys) => new Promise<void>((done) => {
    const { keyboard, audio } = window.__game.registry.get('context') as unknown as { keyboard: { notes: { emit(e: object): void } }; audio: { clock: { nowMs(): number } } };
    const from = audio.clock.nowMs(), left = [...keys].sort((a, b) => a.ms - b.ms);
    const step = () => {
      while (left.length > 0 && from + left[0]!.ms <= audio.clock.nowMs()) {
        const { kind, midi, ms } = left.shift()!;
        keyboard.notes.emit({ kind, midi, velocity: kind === 'on' ? 80 : 0, timeMs: from + ms, source: 'midi' });
      }
      if (left.length === 0) done();
      else setTimeout(step, 5);
    };
    step();
  }), notes.flatMap(({ midi, tick, dur }, i) => [{ kind: 'on', midi, ms: tick * msPerTick }, { kind: 'off', midi, ms: (tick + dur * share(i)) * msPerTick }]));
};
/** Held as the marks ask: a joined note a little into the next, a short one for less than half its time. */
export const heldAsWritten = (asked: readonly (string | null)[]) => (i: number) => (asked[i] === 'staccato' ? 0.4 : asked[i] === 'legato' ? 1.05 : 0.9);

/** Little Steps: C D E F | G F | F E D C | C */
export const LITTLE_STEPS = [60, 62, 64, 65, 67, 65, 65, 64, 62, 60, 60];

/** The index of a player's button on the profiles screen (ft_1_07, slice 2), by the name on it. */
/**
 * Opens the admin page from the profiles screen, through its password gate: types the default password. The gate
 * does not take the mouse, so the keys go to the page. Within 30 minutes of the password there is no gate (ft_1_07.AC8).
 */
export async function openAdminPage(page: Page, password = 'pianor'): Promise<void> {
  await pickUnderGear(page, 'Admin');
  await page.waitForFunction(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'adminGate' || s.scene.key === 'admin'));
  if (await page.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'adminGate'))) {
    await waitForScene(page, 'adminGate');
    await page.keyboard.type(password);
    await page.keyboard.press('Enter');
  }
  await waitForScene(page, 'admin');
}

/** On an admin screen (`sceneKey`): presses the button labelled `label` and Yes on the question it asks (ft_1_07.AC15). */
export async function adminConfirmed(page: Page, sceneKey: 'adminPlayers' | 'adminPlayer', label: string): Promise<void> {
  await clickButton(page, sceneKey, await sceneButton(page, sceneKey, label));
  await expect.poll(() => sceneButton(page, sceneKey, 'Yes')).toBeGreaterThanOrEqual(0);
  await clickButton(page, sceneKey, await sceneButton(page, sceneKey, 'Yes'));
}

/** From the admin menu: Players, then the page of the player named `name` (the active player by default). */
export async function openAdminPlayer(page: Page, name?: string): Promise<void> {
  await clickButton(page, 'admin', await sceneButton(page, 'admin', 'Players'));
  await waitForScene(page, 'adminPlayers');
  const who = name ?? await page.evaluate(() => window.__game.registry.get('context').profiles.profile.name as string);
  await clickButton(page, 'adminPlayers', await sceneButton(page, 'adminPlayers', who));
  await waitForScene(page, 'adminPlayer');
}

/** The name box's Done: a band action since ft_1_20. */
export const nameDone = (page: Page): Promise<number> => sceneButton(page, 'name', 'DONE');

/** Types `name` on the computer keyboard into the name box (it has no letter buttons, ft_1_07.AC6) and presses Done. */
export async function typeName(page: Page, name: string): Promise<void> {
  await waitForScene(page, 'name');
  await page.keyboard.type(name);
  await clickButton(page, 'name', await nameDone(page));
}

/** On the main menu Credits and Admin are under the gear: opens the gear's menu and picks `label` from it. */
export async function pickUnderGear(page: Page, label: string): Promise<void> {
  await clickButton(page, 'profiles', await profileButton(page, 'Credits and admin'));
  await clickButton(page, 'profiles', await profileButton(page, label));
}

/** From the profiles screen: New player (the outlined "+" in the next free place), a name typed on the name box (ft_1_07.AC10), the page of the look left as it is (ft_1_07.AC18), and the new player's room. */
export async function addPlayer(page: Page, name: string): Promise<void> {
  await clickButton(page, 'profiles', await profileButton(page, 'New player'));
  await typeName(page, name);
  await lookDone(page);
}

/** On the page of the student's look (ft_1_07.AC18): Done, and the new player's room. */
export async function lookDone(page: Page): Promise<void> {
  await waitForScene(page, 'look');
  await clickButton(page, 'look', await sceneButton(page, 'look', 'DONE'));
  await waitForScene(page, 'profile');
}

/** The index of a player's button on the profiles screen (its label is the player's name). */
export async function profileButton(page: Page, name: string): Promise<number> {
  return page.evaluate(
    (t) => (window.__game.scene.getScene('profiles').buttons as { objects: { text?: string }[] }[]).findIndex((b) => b.objects.some((o) => o.text === t)),
    name,
  );
}

/** Choose a player on the main menu, then open their piano: the piece list. */
export async function pickProfile(page: Page, name: string): Promise<void> {
  await waitForScene(page, 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, name));
  await waitForScene(page, 'profile');
  await openRoomPiano(page);
}

/** The index of the menu button with this label on the page shown now, or -1. */
export async function menuButton(page: Page, label: string): Promise<number> {
  return page.evaluate(
    // a picture button (the book's turned corners) is found by its label; a piece's title too long for its card is cut with an ellipsis
    (t) => {
      const same = (drawn: string | undefined) => drawn === t || (drawn !== undefined && drawn.length > 4 && drawn.endsWith('…') && t.startsWith(drawn.slice(0, -1)));
      return (window.__game.scene.getScene('menu').buttons as { objects: { text?: string }[]; options: { label: string } }[]).findIndex((b) => b.objects.some((o) => same(o.text)) || same(b.options.label));
    },
    label,
  );
}

/** The labels of the menu's buttons: Back and Settings, then the pieces of this page, then Previous and Next when paged. */
export async function menuLabels(page: Page): Promise<string[]> {
  return page.evaluate(() => (window.__game.scene.getScene('menu').buttons as { objects: { text?: string }[]; sharpFrame: unknown }[]).map((b) => b.objects.filter((o) => o !== b.sharpFrame)[1]?.text ?? ''));
}

/** True for a piece card's label, false for the menu's own buttons (a picture button such as the Back door shows no text). */
export const isPieceLabel = (label: string) => label !== '' && !['Previous', 'Next', 'Back', 'Settings', '+ New piece', 'Order', 'All pieces', 'Composer'].includes(label);

/** The menu's Next in either language. */
const NEXT_WORDS = ['Next', 'Järgmine', 'JÄRGMINE'];

/**
 * Turn the menu's page with a real click on its Previous or Next and wait for the new page. A page turn draws the menu
 * again, which can take longer than the two frames `clickButton` waits on a busy machine, so reading the labels right after
 * the click could still find the old page (a piece list read twice, seen with three and four browsers at once).
 */
export async function turnMenuPage(page: Page, index: number): Promise<void> {
  await clickAndRedraw(page, 'menu', index);
  await waitForScene(page, 'menu');
}

/**
 * Open the page of the menu that has a button with this label and return its index: read page by page in one call to the
 * game, as `menuTitles` does, however many pages the book has by now. The turning itself is tested in `practice.spec.ts`.
 */
export async function showMenuPageWith(page: Page, label: string): Promise<number> {
  await page.evaluate(({ t, nextWords }) => {
    const menu = window.__game.scene.getScene('menu') as unknown as { page: number; redraw(): void; buttons: { disabled: boolean; objects: { text?: string }[]; options: { label: string } }[] };
    const same = (drawn: string | undefined) => drawn === t || (drawn !== undefined && drawn.length > 4 && drawn.endsWith('…') && t.startsWith(drawn.slice(0, -1)));
    for (let at = 0; ; at++) {
      if (menu.page !== at) {
        menu.page = at;
        menu.redraw();
      }
      if (menu.buttons.some((b) => b.objects.some((o) => same(o.text)) || same(b.options.label))) return;
      // the last page's Next is disabled; a short or an empty book has none
      if (!menu.buttons.some((b) => !b.disabled && nextWords.includes(b.options.label))) return;
    }
  }, { t: label, nextWords: NEXT_WORDS });
  await waitForScene(page, 'menu');
  const index = await menuButton(page, label);
  expect(index, `"${label}" is in the menu`).toBeGreaterThanOrEqual(0);
  await buttonDrawn(page, 'menu', index);
  return index;
}

/** Open a piece from the menu with a real click, turning to the page it is on first. */
export async function openPiece(page: Page, title: string): Promise<void> {
  await clickButton(page, 'menu', await showMenuPageWith(page, title));
  await waitForScene(page, 'practice');
}

/**
 * The menu's titles on its first `pages` pages, read in one call to the game: pressing Next takes about eight frames a page,
 * and the whole book that way more than 20 seconds on a slow machine. The turning itself is tested in `practice.spec.ts`.
 */
async function menuTitles(page: Page, pages: number): Promise<string[]> {
  const labels = await page.evaluate(({ most, nextWords }) => {
    const menu = window.__game.scene.getScene('menu') as unknown as {
      page: number; redraw(): void; buttons: { disabled: boolean; objects: { text?: string }[]; sharpFrame: unknown; options: { label: string; tooltip?: string; picture?: unknown; fitted?: unknown } }[];
    };
    const found: string[] = [];
    for (let at = 0; at < most; at++) {
      if (menu.page !== at) {
        menu.page = at;
        menu.redraw();
      }
      found.push(...menu.buttons.map((b) => {
        // a picture alone (the book's tools bookmark) carries no title
        const shown = b.options.picture ? '' : b.objects.filter((o) => o !== b.sharpFrame)[1]?.text ?? '';
        // a piece's title fitted to its card (on two lines, or cut, ft_1_12.AC14) keeps the whole title as its label
        if (b.options.fitted !== undefined && shown !== '') return b.options.label;
        // a title too long for its card is cut with an ellipsis and whole in its tooltip: the whole one is the title
        return shown.endsWith('…') && b.options.tooltip !== undefined ? b.options.tooltip : shown;
      }));
      // the last page's Next is disabled; a short or an empty book has none
      if (!menu.buttons.some((b) => !b.disabled && nextWords.includes(b.options.label))) break;
    }
    return found;
  }, { most: pages, nextWords: NEXT_WORDS });
  return labels.filter(isPieceLabel);
}

/** The piece titles on the menu's first page: enough for a check of what stands first. */
export const firstMenuTitles = (page: Page): Promise<string[]> => menuTitles(page, 1);

/** Every piece title in the menu, from the first page to the last, which stays open. */
export const allMenuTitles = (page: Page): Promise<string[]> => menuTitles(page, Number.POSITIVE_INFINITY);

export async function results(page: Page): Promise<{ accuracy: number; mistakes: number; notes: number; firstTryCorrect: number; hints: { noteNames: number; fingers: number } }> {
  return page.evaluate(() => window.__game.scene.getScene('results').result);
}

/**
 * Let the game run at least `frames` frames and `ms` milliseconds. For a check that something did not happen: a slow machine
 * runs fewer frames in the same time, so waiting on frames too keeps the check from passing before the game had a chance.
 */
export async function letGameRun(page: Page, frames: number, ms = 0): Promise<void> {
  const start = await page.evaluate(() => window.__game.loop.frame);
  const until = Date.now() + ms;
  await page.waitForFunction((f) => window.__game.loop.frame >= f, start + frames);
  const left = until - Date.now();
  if (left > 0) await page.waitForTimeout(left);
}

/** Click the practice screen's button with this label with the real mouse (a pinned action, or an option of the bubble). */
export async function pressPracticeButton(page: Page, label: string): Promise<void> {
  const index = await sceneButton(page, 'practice', label);
  expect(index, `a button ${label}`).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'practice', index);
}

/** The active player's total XP. */
export const totalXp = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.progress.totalXp as number);
/** A piece's own XP (ft_1_13), 0 before it was ever finished. */
export const pieceXp = (page: Page, pieceId: string) => page.evaluate((id) => (window.__game.registry.get('context').profiles.recordFor(id)?.xp ?? 0) as number, pieceId);

/** The active player's name. */
export const playerName = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.profile.name as string);

/** The profile open now made a power user (ft_1_57): a password set (its childlock) and the mark in Admin settings. */
export async function becomePowerUser(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const ctx = window.__game.registry.get('context');
    const id = ctx.profiles.profile.id as string;
    await ctx.profileLocks.setPassword(id, '', 'kodu', 'kodu');
    await ctx.powerUsers.setMarked(id, true);
    await ctx.powerUsers.refresh(id);
  });
}

/** Makes the active player a power user (d317): their own password and the admin's mark; the book is drawn again. */
export async function makePowerUser(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const ctx = window.__game.registry.get('context') as {
      profiles: { profile: { id: string } };
      profileLocks: { setPassword: (id: string, old: string, next: string, repeat: string) => Promise<string> };
      powerUsers: { setMarked: (id: string, on: boolean) => Promise<void>; refresh: (id: string) => Promise<boolean> };
    };
    const id = ctx.profiles.profile.id;
    await ctx.profileLocks.setPassword(id, '', 'kodu', 'kodu');
    await ctx.powerUsers.setMarked(id, true);
    await ctx.powerUsers.refresh(id);
    (window.__game.scene.getScene('menu') as unknown as { scene: { restart(): void } }).scene.restart();
  });
  await waitForScene(page, 'menu');
}

/**
 * A book card's stars pressed with the real mouse (ft_1_12 rule 7): the piece's details screen opens at its info tab;
 * with `tab` 'stats', its stats tab is then pressed (Escape would go back to the book).
 */
export async function openDetails(page: Page, chartId: string, tab: 'info' | 'stats' = 'info'): Promise<void> {
  const point = await page.evaluate((id) => {
    const button = (window.__game.scene.getScene('menu') as unknown as { starsButtons: Map<string, { screenCenter(): { x: number; y: number } }> }).starsButtons.get(id);
    if (!button) throw new Error(`no stars on the card of ${id}`);
    const c = button.screenCenter();
    const canvas = document.querySelector('canvas')!;
    const r = canvas.getBoundingClientRect();
    return { x: r.left + (c.x / canvas.width) * r.width, y: r.top + (c.y / canvas.height) * r.height };
  }, chartId);
  await page.mouse.click(point.x, point.y);
  await waitForScene(page, 'results');
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('results') as unknown as { tab: string }).tab)).toBe('info');
  if (tab === 'info') return;
  await page.evaluate(() => (window.__game.scene.getScene('results') as unknown as { tabButtons: Map<string, { press(): void }> }).tabButtons.get('stats')!.press());
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('results') as unknown as { tab: string }).tab)).toBe('stats');
}

/** The rounds of quests and trainers the profile keeps (core_24.AC6), without their times and places. */
export const roundsKept = (page: Page) => page.evaluate(() => {
  const rounds = (window.__game.registry.get('context').profiles.profile.rounds ?? []) as { kind: string; step: string; of: number; right: number; wrong: number; counted: boolean; plays?: number; left?: true }[];
  return rounds.map(({ kind, step, of, right, wrong, counted, plays, left }) => ({ kind, step, of, right, wrong, counted, ...(plays ? { plays } : {}), ...(left ? { left } : {}) }));
});

/** How many loudnesses the phrase a character plays now has, in the scene's exchange or teaching: one when it is played plainly. */
export const loudnessesOf = (page: Page, scene: string, view: 'exchange' | 'teach'): Promise<number> =>
  page.evaluate(([key, of]) => {
    const { player } = (window.__game.scene.getScene(key!) as unknown as Record<string, { player: { notes: { velocity: number }[] } }>)[of!]!;
    return new Set(player.notes.map((n) => n.velocity)).size;
  }, [scene, view]);

/** The attached piano (the virtual one, or a test's own) as its setup would keep it: only the keys `low` to `high`, nothing else on it (ft_1_89 rule 7). */
export async function setShortPiano(page: Page, low: number, high: number): Promise<void> {
  await page.evaluate(async ([low, high]) => {
    const { pianos } = window.__game.registry.get('context');
    await pianos!.save(pianos!.attached()!.key, { low: low!, high: high!, light: null, sound: null, drums: false, delay: null });
  }, [low, high]);
}

/** What Kiur's or the teacher's exchange over the room shows (ft_1_21.AC14); null when none is open. */
export const trainerState = (page: Page) =>
  page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { trainerState: { who: 'visitor' | 'student' | null; turn: number; done: string | null } | null }).trainerState);
/** Cuts the question playing over the room short. */
export const endTrainerPhrase = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { endTrainerPhrase(): void }).endTrainerPhrase());
/** The keys of the answer the student plays now over the room. */
export const trainerKeys = (page: Page) =>
  page.evaluate(() => ((window.__game.scene.getScene('profile') as unknown as { trainerPhrase: { notes: { midi: number }[] } | null }).trainerPhrase?.notes ?? []).map((n) => n.midi));
/** One question over the room, the `turn`th from 0: cut short, then answered with `wrong` wrong keys first. */
export async function answerInRoom(page: Page, turn: number, wrong = 0): Promise<void> {
  await expect.poll(async () => (await trainerState(page))?.turn, { timeout: 15_000 }).toBe(turn);
  // the question may have ended by itself by now: then it is the student's turn already
  await expect.poll(async () => {
    const who = (await trainerState(page))?.who;
    if (who === 'visitor') await endTrainerPhrase(page);
    return who;
  }).toBe('student');
  const keys = await trainerKeys(page);
  await playWithVirtualPiano(page, [...Array.from({ length: wrong }, () => (keys.includes(61) ? 63 : 61)), ...keys]);
  await expect.poll(async () => (await trainerState(page))?.turn).toBe(turn + 1);
}

/** The button `label` of the songs list, on whichever of its pages it stands (the page is turned to first). */
export async function songsButton(page: Page, label: string): Promise<number> {
  let index = await sceneButton(page, 'songs', label);
  for (let at = 0; index < 0 && at < 10; at++) {
    await page.evaluate((n) => {
      const songs = window.__game.scene.getScene('songs') as unknown as { page: number; redraw(): void };
      songs.page = n;
      songs.redraw();
    }, at);
    index = await sceneButton(page, 'songs', label);
  }
  expect(index, `"${label}" is in the songs list`).toBeGreaterThanOrEqual(0);
  await buttonDrawn(page, 'songs', index);
  return index;
}

/** Presses a song's stars in the songs list, which open its details. */
export async function pressSongStars(page: Page, songId: string): Promise<void> {
  const point = await page.evaluate((id) => {
    const at = (window.__game.scene.getScene('songs') as unknown as { starsButtons: Map<string, { screenCenter(): { x: number; y: number } }> }).starsButtons.get(id)!.screenCenter();
    const canvas = document.querySelector('canvas')!, r = canvas.getBoundingClientRect();
    return { x: r.left + (at.x / canvas.width) * r.width, y: r.top + (at.y / canvas.height) * r.height };
  }, songId);
  await page.mouse.click(point.x, point.y);
}

/**
 * The won prize on the practice screen (ft_1_32.AC22): whether it stands still in its place and wholly on the sheet, so
 * nothing of it is on the bar above, with the sign that a key goes on under it; `at` is its centre and scale. Null with none.
 */
export async function wonPrize(page: Page): Promise<{ still: boolean; onSheet: boolean; goOn: boolean; at: { x: number; y: number; scale: number } } | null> {
  return page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as {
      clefFlight: { from: { x: number; y: number; w: number; h: number } } | null;
      playSession: { clef: { x: number; y: number; scale: number } | null; goOn: unknown[]; sheetArea: { x: number; y: number; w: number; h: number } };
    };
    const { clef, goOn, sheetArea: sheet } = scene.playSession;
    const box = scene.clefFlight?.from;
    if (!clef || !box) return null;
    return {
      still: Math.abs(clef.x - (box.x + box.w / 2)) < 1 && Math.abs(clef.y - (box.y + box.h / 2)) < 1,
      onSheet: box.x > sheet.x && box.y > sheet.y && box.x + box.w < sheet.x + sheet.w && box.y + box.h < sheet.y + sheet.h,
      goOn: goOn.length > 0,
      at: { x: Math.round(clef.x), y: Math.round(clef.y), scale: Math.round(clef.scale * 100) / 100 },
    };
  });
}

/** Opens a card's choices (its three dots, ft_1_12.AC18) in the piece book, unless they are open already. */
export async function openCardChoices(page: Page, id: string): Promise<void> {
  const open = () => page.evaluate((k) => {
    const menu = window.__game.scene.getScene('menu') as unknown as { setsOpenFor: string | null; pinButtons: Map<string, unknown> };
    return menu.setsOpenFor === k && menu.pinButtons.has(k);
  }, id);
  if (await open()) return;
  const point = await page.evaluate((k) => {
    const c = (window.__game.scene.getScene('menu') as unknown as { hideButtons: Map<string, { screenCenter(): { x: number; y: number } }> }).hideButtons.get(k)!.screenCenter();
    const canvas = document.querySelector('canvas')!;
    const r = canvas.getBoundingClientRect();
    return { x: r.left + (c.x / canvas.width) * r.width, y: r.top + (c.y / canvas.height) * r.height };
  }, id);
  await page.mouse.click(point.x, point.y);
  await expect.poll(open).toBe(true);
}
