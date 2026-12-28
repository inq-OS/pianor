// Covers ft_1_90.AC1 to AC8: around the room, the map and a scene with the piano's own keys and nothing else.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { expectNoErrors, letGameRun, openGame, waitForScene, activeScenes, type PageErrors } from './helpers';

const LOW = 36, HIGH = 96;

interface Nav { open: boolean; page: number; pages: number; hint: boolean; on: Record<number, string> }
const nav = (page: Page, scene: string) => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { pianoNavigator: { now: Nav } }).pianoNavigator.now, scene);

/** One key of the virtual EZ-220, down and up as a finger does, once the notes have settled. */
async function key(page: Page, midi: number, heldMs = 60): Promise<void> {
  await page.waitForTimeout(300);
  await page.evaluate((m) => window.__virtualDevice!.press(m, 70), midi);
  await page.waitForTimeout(heldMs);
  await page.evaluate((m) => window.__virtualDevice!.release(m), midi);
}

/** The keys lit on the virtual EZ-220 now: a note on or off on the light channel. */
const litKeys = (page: Page) => page.evaluate(() => {
  const lit = new Set<number>();
  for (const { data } of (window as unknown as { __virtualDevice: { output: { sent: { data: number[] }[] } } }).__virtualDevice.output.sent) {
    if (data[0] === 0x90) lit.add(data[1]!);
    if (data[0] === 0x80) lit.delete(data[1]!);
  }
  return [...lit].sort((a, b) => a - b);
});

const shot = async (page: Page, name: string): Promise<void> => {
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` });
};

/** The notes up, whatever was played just before. */
async function openNotes(page: Page, scene: string): Promise<void> {
  await page.waitForTimeout(800);
  await page.evaluate(([low, next]) => { const d = window.__virtualDevice!; d.press(low!, 70); d.press(next!, 70); d.release(next!); d.release(low!); }, [LOW, LOW + 2]);
  await expect.poll(async () => (await nav(page, scene)).open).toBe(true);
}

/** Plays the note the thing of this name stands on, turning the pages with the highest key until it is there. */
async function playTo(page: Page, scene: string, name: string | RegExp): Promise<void> {
  await expect.poll(async () => (await nav(page, scene)).open).toBe(true);
  for (let turn = 0; turn < 8; turn++) {
    const now = await nav(page, scene);
    const hit = Object.entries(now.on).find(([, label]) => (typeof name === 'string' ? label === name : name.test(label)));
    if (hit) return key(page, Number(hit[0]));
    await key(page, HIGH);
    await expect.poll(async () => { const next = await nav(page, scene); return next.open && next.page !== now.page; }).toBe(true);
  }
  throw new Error(`nothing called ${name} on the notes of ${scene}`);
}

async function openRoom(page: Page, query = '?device=virtual&actors=1'): Promise<PageErrors> {
  const errors = await openGame(page, query);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'profile');
  await letGameRun(page, 3, 50);
  return errors;
}

test('ft_1_90.AC1 ft_1_90.AC8 from the room by the door to the map, into a place, through a talk and back, on the piano alone', async ({ page }) => {
  const errors = await openRoom(page);
  await shot(page, '0-room');
  // a note played in the room is music, and shows which key brings the notes up
  await key(page, 55);
  await expect.poll(() => nav(page, 'profile')).toMatchObject({ open: false, hint: true });
  await shot(page, '1-hint');
  await openNotes(page, 'profile');
  await letGameRun(page, 3, 50);
  await shot(page, '2-room-notes');
  const room = await nav(page, 'profile');
  expect(Object.keys(room.on).map(Number)).toEqual([60, 62, 64, 65, 67, 69, 71, 72].slice(0, Object.keys(room.on).length));
  expect(await litKeys(page)).toEqual([LOW, ...Object.keys(room.on).map(Number), HIGH]);
  await playTo(page, 'profile', 'Door');
  await waitForScene(page, 'keriMap');
  // the hands are on the piano: the map opens with its notes up
  await expect.poll(async () => (await nav(page, 'keriMap')).open).toBe(true);
  // more things than one page of notes holds: the highest key is lit for the next page
  await expect.poll(async () => (await litKeys(page)).join()).toBe([LOW, ...Object.keys((await nav(page, 'keriMap')).on), HIGH].join());
  await letGameRun(page, 3, 50);
  await shot(page, '3-map-notes');
  await playTo(page, 'keriMap', /knoll/i);
  await waitForScene(page, 'knoll');
  await expect.poll(async () => (await nav(page, 'knoll')).open).toBe(true);
  await letGameRun(page, 3, 50);
  await shot(page, '4-knoll-notes');
  await playTo(page, 'knoll', '???');
  const talk = () => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { talkState: { showing: string } | null }).talkState);
  await expect.poll(talk).not.toBeNull();
  await letGameRun(page, 3, 50);
  await shot(page, '5-talk-line');
  for (let i = 0; i < 12 && (await talk())?.showing !== 'choices'; i++) await key(page, 60);
  expect((await talk())?.showing).toBe('choices');
  await expect.poll(async () => Object.keys((await nav(page, 'knoll')).on).length).toBeGreaterThan(1);
  await letGameRun(page, 3, 50);
  await shot(page, '6-talk-choices');
  // the lowest key: out of the talk, then back to the map, then the room
  await key(page, LOW);
  await expect.poll(talk).toBeNull();
  await key(page, LOW);
  await waitForScene(page, 'keriMap');
  await expect.poll(async () => (await nav(page, 'keriMap')).open).toBe(true);
  await key(page, LOW);
  await waitForScene(page, 'profile');
  // home again the notes stay away, for playing freely; called up, the lowest key puts them away: there is nowhere further back
  await letGameRun(page, 5, 50);
  expect((await nav(page, 'profile')).open).toBe(false);
  expect(await litKeys(page)).toEqual([]);
  await openNotes(page, 'profile');
  await key(page, LOW);
  await expect.poll(async () => (await nav(page, 'profile')).open).toBe(false);
  expect(await activeScenes(page)).toContain('profile');
  expectNoErrors(errors);
});

test('ft_1_90.AC2 ft_1_90.AC3 a held key shows its thing, a second key takes it back, and the highest key turns to the other things', async ({ page }) => {
  const errors = await openRoom(page);
  await openNotes(page, 'profile');
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__virtualDevice!.press(60, 70));
  await letGameRun(page, 3, 50);
  const ring = () => page.evaluate(() => (window.__game.scene.getScene('profile').focusables() as { focused: boolean }[]).some((b) => b.focused));
  expect(await ring()).toBe(true);
  await shot(page, '7-held');
  await page.evaluate(() => { window.__virtualDevice!.press(62, 70); window.__virtualDevice!.release(62); window.__virtualDevice!.release(60); });
  await letGameRun(page, 3, 50);
  expect(await ring()).toBe(false);
  expect(await activeScenes(page)).toContain('profile');
  const { pages } = await nav(page, 'profile');
  expect(pages).toBeGreaterThan(1);
  await key(page, HIGH);
  await expect.poll(async () => (await nav(page, 'profile')).page).toBe(1);
  // both read at each try: the new page's notes come up a moment after its number
  await expect.poll(async () => {
    const things = Object.keys((await nav(page, 'profile')).on);
    return things.length > 0 && (await litKeys(page)).join() === [LOW, ...things, HIGH].join();
  }).toBe(true);
  await letGameRun(page, 3, 50);
  await shot(page, '8-room-page-2');
  expectNoErrors(errors);
});

test('ft_1_90.AC4 playing in the room goes nowhere: the lowest key alone, a run up from it, chords, and a tune', async ({ page }) => {
  const errors = await openRoom(page);
  await page.evaluate(() => {
    const d = window.__virtualDevice!;
    for (const chord of [[36, 40, 43], [60, 64, 67], [36, 48]]) { for (const m of chord) d.press(m, 70); for (const m of chord) d.release(m); }
    for (const m of [36, 38, 40, 41, 43, 45, 47, 48, 60, 62, 64, 65, 67, 72]) { d.press(m, 70); d.release(m); }
  });
  await letGameRun(page, 3, 50);
  expect((await nav(page, 'profile')).open).toBe(false);
  // the lowest key by itself, tried by a child in the quiet
  await page.waitForTimeout(800);
  await key(page, LOW);
  await letGameRun(page, 3, 50);
  expect((await nav(page, 'profile')).open).toBe(false);
  expect(await activeScenes(page)).toContain('profile');
  expectNoErrors(errors);
});

test('ft_1_90.AC7 the mouse and the laptop keys put the notes away, and work as before', async ({ page }) => {
  const errors = await openRoom(page);
  await openNotes(page, 'profile');
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await nav(page, 'profile')).open).toBe(false);
  await openNotes(page, 'profile');
  await page.mouse.click(4, 400);
  await expect.poll(async () => (await nav(page, 'profile')).open).toBe(false);
  expectNoErrors(errors);
});
