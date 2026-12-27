// Covers ft_1_67.AC6 (the pins with each stage's counted mistakes on the room's strip and the piece's map) and ft_1_67.AC7 (the two choices on a gate with some, and the grind screen).
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, clickButton, clickToolbar, expectNoErrors, openGame, openSettings, sceneTexts, waitForScene } from './helpers';
import { playInTime, playThrough, press, probe, runNow } from './lapRuns';

const PIECE = 'lantern-waltz';
const SHOTS = process.env.SHOT_DIR;
// the maintainer's screenshots are taken at twice the pixels; the run in CI keeps the usual page
if (SHOTS) test.use({ deviceScaleFactor: 2 });

const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

/** From the main menu into the first player's room, the piece in hand with mistakes counted at its spots. */
async function toRoom(page: Page) {
  const errors = await openGame(page, '?device=virtual&learn=1', 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  await page.evaluate((id) => {
    const profiles = window.__game.registry.get('context').profiles;
    profiles.holdPiece(id);
    // Lantern Waltz is in three-four: bar b, beat k (from 0) is tick (3b + k) * 480
    const spot = (bar: number, beat: number, stage: string, count: number) => ({ bar, tick: (3 * bar + beat) * 480, stage, count });
    const spots = [spot(2, 1, 'notes', 3), spot(6, 1, 'notes', 1), spot(4, 0, 'pulse', 2), spot(5, 2, 'tempo', 12)];
    return profiles.saveLearnProgress(id, { ...profiles.learnProgressOf(id), spots });
  }, PIECE);
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('profile');
  });
  await waitForScene(page, 'profile');
  return errors;
}

/** The names of what a scene drew, also in its layers, that begin with `prefix`. */
const named = (page: Page, key: string, prefix: string) => page.evaluate(([key, prefix]) => {
  interface Drawn { name: string; list?: Drawn[] }
  const { children } = window.__game.scene.getScene(key!) as unknown as { children: { list: Drawn[] } };
  const names = (list: Drawn[]): string[] => list.flatMap((o) => [o.name, ...names(o.list ?? [])]);
  return names(children.list).filter((name) => name.startsWith(prefix!)).sort();
}, [key, prefix]);

test('ft_1_67.AC6 the strip and the map carry a pin at each stage with counted mistakes, the map with the count beside it', async ({ page }) => {
  const errors = await toRoom(page);
  await expect.poll(() => named(page, 'profile', 'pin:')).toEqual(['pin:notes', 'pin:pulse', 'pin:tempo']);
  await shot(page, 'pins-1-strip');
  await press(page, 'profile', 'The piece\'s map');
  await waitForScene(page, 'pieceMap');
  await expect.poll(() => named(page, 'pieceMap', 'pin:')).toEqual(['pin:notes', 'pin:pulse', 'pin:tempo']);
  expect(await named(page, 'pieceMap', 'pinCount:')).toHaveLength(3);
  await expect.poll(() => sceneTexts(page, 'pieceMap')).toEqual(expect.arrayContaining(['×4', '×2', '×12']));
  // the map has swung open
  await page.waitForTimeout(800);
  await shot(page, 'pins-2-map');
  expectNoErrors(errors);
});

const spotsKept = (page: Page) => page.evaluate((id) =>
  ((window.__game.registry.get('context').profiles.learnProgressOf(id) as { spots?: { bar: number; stage: string }[] }).spots ?? []).map((s) => `${s.stage}:${s.bar}`), PIECE);

/** From the room to the map, and a press on `gate`: its two choices. */
async function toChoice(page: Page, gate: string): Promise<void> {
  await press(page, 'profile', 'The piece\'s map');
  await waitForScene(page, 'pieceMap');
  await press(page, 'pieceMap', gate);
  await waitForScene(page, 'gateChoice');
  await expect.poll(() => named(page, 'gateChoice', 'choice:')).toEqual(['choice:grind', 'choice:play']);
}

test('ft_1_67.AC7 a gate with mistakes offers two choices; a press beside them goes back, ▶ plays the stage again', async ({ page }) => {
  const errors = await toRoom(page);
  await toChoice(page, 'Pulse');
  await page.waitForTimeout(800);
  await shot(page, 'grind-1-choice');
  await page.keyboard.press('Escape');
  await expect.poll(() => activeScenes(page)).not.toContain('gateChoice');
  await waitForScene(page, 'pieceMap');
  await press(page, 'pieceMap', 'Pulse');
  await press(page, 'gateChoice', 'Play the stage again');
  await waitForScene(page, 'practice');
  // the stage's own run, not the grind's
  expect(await probe(page)).toBeNull();
  expectNoErrors(errors);
});

test('ft_1_67.AC7 the grind plays each mistake\'s loop until it is held twice in a row, clears it and goes on to the next; the last one leads back to the map', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await toRoom(page);
  await toChoice(page, 'Notes');
  // a key on the piano picks the grind
  await page.evaluate(() => { window.__virtualDevice!.press(60, 80); window.__virtualDevice!.release(60); });
  await waitForScene(page, 'practice');
  await expect.poll(() => named(page, 'practice', 'chip:')).toEqual(['chip:notes:2:current', 'chip:notes:6:open', 'chip:pulse:4:open', 'chip:tempo:5:open']);
  expect(await runNow(page)).toMatchObject({ kind: 'grind', firstBar: 2, lastBar: 2, lane: false });
  await page.waitForTimeout(800);
  await shot(page, 'grind-2-notes');
  // a lap with a wrong key holds nothing; two right ones in a row clear the bar
  await playThrough(page);
  await expect.poll(() => named(page, 'practice', 'rings:')).toEqual(['rings:1/2']);
  await playThrough(page, { wrongBefore: 1 });
  await expect.poll(() => named(page, 'practice', 'rings:')).toEqual(['rings:0/2']);
  await playThrough(page);
  await playThrough(page);
  expect(await spotsKept(page)).not.toContain('notes:2');
  await expect.poll(() => named(page, 'practice', 'chip:')).toEqual(['chip:notes:2:cleared', 'chip:notes:6:current', 'chip:pulse:4:open', 'chip:tempo:5:open']);
  for (let lap = 0; lap < 2; lap++) await playThrough(page);
  // Pulse at the student's own pace with the beat lane; its mistake on the bar's first beat is reached from the bar before
  expect(await runNow(page)).toMatchObject({ firstBar: 3, lastBar: 4, lane: true });
  await page.waitForTimeout(400);
  await shot(page, 'grind-3-pulse');
  for (let lap = 0; lap < 2; lap++) await playThrough(page);
  // Tempo waits for the start, then counts in; its tempo rises with each lap held
  expect(await runNow(page)).toMatchObject({ firstBar: 5, lastBar: 5 });
  await expect.poll(() => named(page, 'practice', 'grindStart')).toEqual(['grindStart']);
  await page.waitForTimeout(400);
  await shot(page, 'grind-4-tempo');
  await page.keyboard.press('Enter');
  await expect.poll(() => named(page, 'practice', 'grindStart')).toEqual([]);
  const { percent } = await runNow(page);
  await playThrough(page);
  expect((await runNow(page)).percent).toBeGreaterThan(percent);
  await playInTime(page, await runNow(page));
  // hands that play on past the last lap are no answer to it: it stays until the first key after a pause (ft_1_64.AC13)
  const stayed = await page.evaluate(async () => {
    const waits = () => (window.__game.scene.getScene('practice') as unknown as { learnedGoOn: unknown }).learnedGoOn !== null;
    const tap = async () => {
      window.__virtualDevice!.press(60, 80);
      window.__virtualDevice!.release(60);
      await new Promise((resolve) => setTimeout(resolve, 200));
    };
    for (let i = 0; i < 75 && !waits(); i++) await tap();
    for (let i = 0; i < 4; i++) await tap();
    return waits();
  });
  expect(stayed).toBe(true);
  await page.waitForTimeout(800);
  // nothing is left to grind: every chip is ticked until a key is played after a pause, then the map again, without a pin
  await expect.poll(async () => (await probe(page)).waitsForKey, { timeout: 15_000 }).toBe(true);
  expect((await named(page, 'practice', 'chip:')).every((name) => name.endsWith(':cleared'))).toBe(true);
  await shot(page, 'grind-5-cleared');
  await page.evaluate(() => { window.__virtualDevice!.press(60, 80); window.__virtualDevice!.release(60); });
  await waitForScene(page, 'pieceMap');
  expect(await spotsKept(page)).toEqual([]);
  expect(await named(page, 'pieceMap', 'pin:')).toEqual([]);
  expectNoErrors(errors);
});

/** The grind opened from the room at the chips of `stage`, as its gate's second choice opens it. */
async function toGrind(page: Page, stage: string): Promise<void> {
  await page.evaluate(([id, stage]) => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('practice', { chartId: id, learn: true, layer: 'grind', grindFrom: stage, learnFrom: 'pieceMap' });
  }, [PIECE, stage]);
  await waitForScene(page, 'practice');
}

test('ft_1_67.AC7 a Tempo mistake that waits for its start goes on waiting after the beat dots\' editor and starts no click while the game plays the bars', async ({ page }) => {
  const errors = await toRoom(page);
  await toGrind(page, 'tempo');
  const clicking = () => page.evaluate(() => window.__game.registry.get('context').audio.metronome.running as boolean);
  const waits = () => named(page, 'practice', 'grindStart');
  await expect.poll(waits).toEqual(['grindStart']);
  // a key played in the editor over the screen starts nothing under it
  await press(page, 'practice', 'Beat dots');
  await waitForScene(page, 'beat-lanes');
  await page.evaluate(() => { window.__virtualDevice!.press(60, 80); window.__virtualDevice!.release(60); });
  await page.keyboard.press('Escape');
  await expect.poll(() => activeScenes(page)).not.toContain('beat-lanes');
  expect(await waits()).toEqual(['grindStart']);
  expect(await clicking()).toBe(false);
  // the game plays the bars without the click, then the lap waits again
  await press(page, 'practice', 'Listen');
  await expect.poll(waits).toEqual([]);
  expect(await clicking()).toBe(false);
  await expect.poll(waits, { timeout: 20_000 }).toEqual(['grindStart']);
  // any key starts it, and that key is not judged: the lap played then holds
  await page.evaluate(() => { window.__virtualDevice!.press(60, 80); window.__virtualDevice!.release(60); });
  await expect.poll(clicking).toBe(true);
  await playThrough(page);
  await expect.poll(() => named(page, 'practice', 'rings:')).toEqual(['rings:1/2']);
  expectNoErrors(errors);
});

test('ft_1_67.AC7 back from the settings the grind stands where the last lap left it', async ({ page }) => {
  const errors = await toRoom(page);
  await toGrind(page, 'notes');
  await playThrough(page);
  await playInTime(page, await runNow(page));
  // the lap that clears the bar has just ended: the settings opened at that moment lose nothing
  await expect.poll(async () => (await probe(page)).going).toBe(false);
  await openSettings(page);
  await clickToolbar(page, 'back');
  await waitForScene(page, 'practice');
  await expect.poll(() => named(page, 'practice', 'chip:')).toEqual(['chip:notes:2:cleared', 'chip:notes:6:current', 'chip:pulse:4:open', 'chip:tempo:5:open']);
  expectNoErrors(errors);
});
