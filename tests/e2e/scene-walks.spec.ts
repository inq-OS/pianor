// Covers ft_1_24.AC10 to AC12: characters walk inside a scene: one strolls to another place, waits while the pointer is on it, is
// spoken to where it stands and goes on after; with reduced motion everybody stays.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { buttonPoint, clickButton, expectNoErrors, letGameRun, openGame, pressOf, sceneButton, waitForScene, type PageErrors } from './helpers';

interface Stance { x: number; y: number; facing: string; walking: boolean; seat?: string }
interface Scene { stanceOf(id: string): Stance | null; talkState: unknown; walkers: { tick(ms: number): void }; warm: Set<string> }

// The walking pictures are painted in the game's spare moments, one character after the other: 45 s for the last of them on an idle
// machine without a graphics card, over a minute on CI, and more with everyone who joins.
test.slow();

const him = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('plaza') as unknown as Scene).stanceOf('fisherman')!);

/** The plaza with the fisherman on it (`?actors=1`). */
async function openPlaza(page: Page, more = ''): Promise<PageErrors> {
  const errors = await openGame(page, `?actors=1${more}`);
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('plaza'); });
  await waitForScene(page, 'plaza');
  await page.waitForFunction(() => (window.__game.scene.getScene('plaza') as unknown as Scene).stanceOf('fisherman') !== null);
  return errors;
}

type Hours = Scene & { today: { picked: Record<string, string>; characters: Record<string, string>; wanderers: object }; redraw(): void; followHours(): void };

/** The plaza with the fisherman alone on it, without the day's draw: nobody stands on a place he may go to, whoever has joined the cast. */
async function openHisPlaza(page: Page): Promise<PageErrors> {
  const errors = await openGame(page);
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('plaza'); });
  await waitForScene(page, 'plaza');
  await page.waitForFunction(() => (window.__game.scene.getScene('plaza') as unknown as { today: unknown }).today !== null);
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('plaza') as unknown as Hours;
    scene.today = { picked: { fisherman: 'plaza' }, characters: { fisherman: 'plaza' }, wanderers: {} };
    scene.redraw();
  });
  await expect.poll(() => pressOf(page, 'plaza', 'fisherman')).toBeGreaterThanOrEqual(0);
  return errors;
}

test('ft_1_24.AC10 a character strolls to another place, waits for the pointer, talks where it stands and goes on', async ({ page }) => {
  const errors = await openHisPlaza(page);
  const home = await him(page);
  expect(home).toMatchObject({ x: 400, y: 296, walking: false });
  await page.waitForFunction(() => (window.__game.scene.getScene('plaza') as unknown as Scene).warm.has('fisherman'));
  // he walks by his own nature, not as is usual (ft_1_24.AC13)
  expect(await page.evaluate(() => (window.__game.scene.getScene('plaza') as unknown as { bearingNow(id: string): { home: number } }).bearingNow('fisherman').home)).toBeGreaterThan(1.1);
  // his rest passes at once
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('plaza') as unknown as Scene;
    for (let t = 0; t < 3_600_000 && !scene.stanceOf('fisherman')!.walking; t += 50) scene.walkers.tick(50);
  });
  await expect.poll(async () => { const at = await him(page); return at.walking && Math.hypot(at.x - home.x, at.y - home.y) > 8; }).toBe(true);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/stroll.png` });
  // the press area goes with him, and he waits while the pointer is on it
  const button = await pressOf(page, 'plaza', 'fisherman');
  const at = await buttonPoint(page, 'plaza', button);
  await page.mouse.move(at.x, at.y);
  await letGameRun(page, 3, 100);
  const waits = await him(page);
  expect(waits.walking).toBe(true);
  await letGameRun(page, 10, 500);
  expect(await him(page)).toEqual(waits);
  await clickButton(page, 'plaza', button);
  const talking = () => page.evaluate(() => (window.__game.scene.getScene('plaza') as unknown as Scene).talkState !== null);
  await expect.poll(talking).toBe(true);
  await page.mouse.move(5, at.y);
  await letGameRun(page, 10, 500);
  expect(await him(page)).toEqual(waits);
  await page.keyboard.press('Escape');
  await expect.poll(talking).toBe(false);
  // he goes on by himself, the talk over and the pointer off him
  await expect.poll(async () => { const at = await him(page); return at.x !== waits.x || at.y !== waits.y; }, { timeout: 30_000 }).toBe(true);
  // the rest of his way passes at once: how long it takes on the clock is the machine's
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('plaza') as unknown as Scene;
    for (let t = 0; t < 90_000 && scene.stanceOf('fisherman')!.walking; t += 50) scene.walkers.tick(50);
  });
  expect((await him(page)).walking).toBe(false);
  expect((await him(page)).x).not.toBe(home.x);
  expectNoErrors(errors);
});

test('ft_1_24.AC10 a character whose hours close is seen leaving, and cannot be pressed as it goes', async ({ page }) => {
  const errors = await openHisPlaza(page);
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('plaza') as unknown as Hours;
    scene.today = { ...scene.today, picked: {} };
    scene.followHours();
  });
  await page.waitForFunction(() => (window.__game.scene.getScene('plaza') as unknown as Scene).warm.has('fisherman'));
  await expect.poll(async () => { const at = await him(page); return at.walking && at.x !== 400; }).toBe(true);
  expect(await pressOf(page, 'plaza', 'fisherman')).toBe(-1);
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('plaza') as unknown as Scene;
    for (let t = 0; t < 90_000 && scene.stanceOf('fisherman'); t += 50) scene.walkers.tick(50);
  });
  await expect.poll(() => him(page)).toBeNull();
  expectNoErrors(errors);
});

test('ft_1_25.AC2 a scene left open overnight has the next day\'s cast once nothing is open over it: yesterday\'s visitor walks off', async ({ page }) => {
  const errors = await openGame(page);
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('plaza'); });
  await waitForScene(page, 'plaza');
  type Night = Scene & { today: object | null; castDay: string; menuOpen: boolean; wanderersHere: { ids: string[] }; pressWanderer(id: string): boolean; closeWanderer(): void; redraw(): void; followHours(): void };
  await page.waitForFunction(() => (window.__game.scene.getScene('plaza') as unknown as Night).today !== null);
  const seen = () => page.evaluate(() => { const s = window.__game.scene.getScene('plaza') as unknown as Night; return { day: s.castDay, ids: s.wanderersHere.ids }; });
  // the sailor came yesterday, and asks for its piece as the day turns
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('plaza') as unknown as Night;
    scene.castDay = '1998-11-19';
    scene.today = { picked: {}, characters: {}, wanderers: { sailor: { scene: 'plaza', piece: 'little-steps' } }, helper: null };
    scene.redraw();
    scene.pressWanderer('sailor');
    scene.followHours();
  });
  await letGameRun(page, 5, 200);
  expect(await seen()).toEqual({ day: '1998-11-19', ids: ['sailor'] });
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('plaza') as unknown as Night;
    scene.closeWanderer();
  });
  // a read that fails changes nothing, and the next look reads again
  await page.evaluate(async () => {
    const scene = window.__game.scene.getScene('plaza') as unknown as Night, { profiles } = window.__game.registry.get('context');
    const read = profiles.curriculumOf;
    profiles.curriculumOf = () => Promise.reject(new Error('not read'));
    scene.followHours();
    await new Promise((done) => { setTimeout(done, 200); });
    profiles.curriculumOf = read;
  });
  expect(await seen()).toEqual({ day: '1998-11-19', ids: ['sailor'] });
  await page.evaluate(() => (window.__game.scene.getScene('plaza') as unknown as Night).followHours());
  await expect.poll(seen).toEqual({ day: expect.stringMatching(/^\d{4}-\d\d-\d\d$/), ids: [] });
  await expect.poll(() => sceneButton(page, 'plaza', 'Sailor')).toBe(-1);
  const him = () => page.evaluate(() => (window.__game.scene.getScene('plaza') as unknown as Scene).stanceOf('sailor'));
  expect(await him()).not.toBeNull();
  await page.waitForFunction(() => (window.__game.scene.getScene('plaza') as unknown as Scene).warm.has('sailor'));
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('plaza') as unknown as Scene;
    for (let t = 0; t < 90_000 && scene.stanceOf('sailor'); t += 50) scene.walkers.tick(50);
  });
  await expect.poll(him).toBeNull();
  expectNoErrors(errors);
});

test('ft_1_24.AC10 one who came in over a way out is pressed on its place, and of two that overlap the one in front takes the press', async ({ page }) => {
  const errors = await openGame(page);
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('crossroads'); });
  await waitForScene(page, 'crossroads');
  type Cross = Scene & { today: object | null; coming: Map<string, string>; sceneData: { places: { id: string }[] }; redraw(): void; walkers: { stand(id: string, place: object): void; walkers: Map<string, { place: object }> } };
  await page.waitForFunction(() => (window.__game.scene.getScene('crossroads') as unknown as Cross).today !== null);
  // others stand on his place and on the one beside it, so he ends on the path to the plaza, by which he comes
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('crossroads') as unknown as Cross;
    for (const id of ['spot-2', 'spot-6']) scene.walkers.stand(`other-${id}`, scene.sceneData.places.find((p) => p.id === id)!);
    scene.coming.set('fisherman', 'plaza');
    scene.today = { picked: { fisherman: 'crossroads' }, characters: { fisherman: 'crossroads' }, wanderers: {} };
    scene.redraw();
  });
  const stance = () => page.evaluate(() => (window.__game.scene.getScene('crossroads') as unknown as Cross).stanceOf('fisherman'));
  expect(await stance()).toMatchObject({ walking: true });
  await expect.poll(stance, { timeout: 30_000 }).toMatchObject({ walking: false, x: 388, y: 196 });
  await expect.poll(() => pressOf(page, 'crossroads', 'fisherman')).toBeGreaterThanOrEqual(0);
  // the sailor, drawn after him, stands just behind him
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('crossroads') as unknown as Cross;
    scene.today = { picked: { fisherman: 'crossroads' }, characters: { fisherman: 'crossroads' }, wanderers: { sailor: { scene: 'crossroads', piece: 'little-steps' } } };
    scene.redraw();
    const at = scene.walkers.walkers.get('sailor')!;
    at.place = { id: 'behind', x: 390, y: 190, facing: 'left', scale: 0.4 };
    scene.redraw();
  });
  await letGameRun(page, 3, 100);
  await clickButton(page, 'crossroads', await pressOf(page, 'crossroads', 'fisherman'));
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('crossroads') as unknown as Scene).talkState !== null)).toBe(true);
  expectNoErrors(errors);
});

test('ft_1_24.AC11 on the knoll one sits down on a log and talks sitting', async ({ page }) => {
  const errors = await openGame(page);
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('knoll'); });
  await waitForScene(page, 'knoll');
  await page.waitForFunction(() => (window.__game.scene.getScene('knoll') as unknown as { today: unknown }).today !== null);
  // he alone is here: the pictures of the others' walks are made one by one before his, minutes long on a slow machine
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('knoll') as unknown as { today: object; redraw(): void };
    scene.today = { picked: { fisherman: 'knoll' }, characters: { fisherman: 'knoll' }, wanderers: {} };
    scene.redraw();
  });
  await page.waitForFunction(() => (window.__game.scene.getScene('knoll') as unknown as Scene).warm.has('fisherman'));
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('knoll') as unknown as Scene;
    for (let t = 0; t < 3_600_000 && !scene.stanceOf('fisherman')!.seat; t += 50) scene.walkers.tick(50);
  });
  const seated = () => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as Scene).stanceOf('fisherman'));
  expect(await seated()).toMatchObject({ walking: false, seat: 'log' });
  await letGameRun(page, 3, 100);
  // the press area is as high as he sits, not as he walked
  const high = await page.evaluate((i) => (window.__game.scene.getScene('knoll') as unknown as { buttons: { rect: { height: number } }[] }).buttons[i]!.rect.height, await pressOf(page, 'knoll', 'fisherman'));
  expect(high).toBeLessThan(48);
  await clickButton(page, 'knoll', await pressOf(page, 'knoll', 'fisherman'));
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as Scene).talkState !== null)).toBe(true);
  expect(await seated()).toMatchObject({ seat: 'log' });
  expectNoErrors(errors);
});

test('ft_1_24.AC10 with reduced motion a character stays on its place', async ({ page }) => {
  const errors = await openPlaza(page, '&motion=still');
  await letGameRun(page, 10, 1000);
  expect(await page.evaluate(() => (window.__game.scene.getScene('plaza') as unknown as Scene).warm.size)).toBe(0);
  expect(await him(page)).toMatchObject({ x: 400, y: 296, walking: false });
  expectNoErrors(errors);
});

test('ft_1_24.AC12 while the student talks with one the others turn to it and listen, and look their own way after', async ({ page }) => {
  const errors = await openPlaza(page);
  type Company = Scene & { today: { wanderers: object }; redraw(): void; poseOf(id: string): string; };
  // the day's cast is read, or it would take the sailor out again
  await page.waitForFunction(() => (window.__game.scene.getScene('plaza') as unknown as { today: unknown }).today !== null);
  // the sailor stands to the right of the fisherman, looking away from him; nobody plays, or it would listen on after the talk
  await page.evaluate(() => {
    // nobody plays a tune of its own meanwhile: one that plays stands as a player does
    const { placeSounds } = window.__game.registry.get('context');
    if (placeSounds) Object.defineProperties(placeSounds, { plays: { value: () => false }, playingNow: { get: () => null } });
    const scene = window.__game.scene.getScene('plaza') as unknown as Company & { today: object; walkers: { walkers: Map<string, { place: object; walk: null }> } };
    scene.today = { ...scene.today, wanderers: { sailor: { scene: 'plaza', piece: 'little-steps' } } };
    scene.redraw();
    const { x, y } = scene.stanceOf('fisherman')!;
    Object.assign(scene.walkers.walkers.get('sailor')!, { place: { id: 'beside', x: x + 60, y, facing: 'right' }, walk: null });
  });
  const sailorNow = () => page.evaluate(() => {
    const scene = window.__game.scene.getScene('plaza') as unknown as Company;
    return [scene.stanceOf('sailor')!.facing, scene.poseOf('sailor')];
  });
  expect(await sailorNow()).toEqual(['right', 'idle']);
  await clickButton(page, 'plaza', await pressOf(page, 'plaza', 'fisherman'));
  await expect.poll(sailorNow).toEqual(['left', 'listen']);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/listens.png` });
  await page.mouse.move(5, 5);
  await page.keyboard.press('Escape');
  await expect.poll(sailorNow, { timeout: 15_000 }).toEqual(['right', 'idle']);
  expectNoErrors(errors);
});
