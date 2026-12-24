// Covers ft_1_90.AC10 and AC11: practice and the trainers from the piano's own keys, with the play waiting and nothing judged.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, expectNoErrors, letGameRun, openFromStand, openGame, openPiece, waitForScene } from './helpers';

const LOW = 36, NEXT = 38, HIGH = 96;

interface Nav { open: boolean; page: number; pages: number; hint: boolean; on: Record<number, string> }
const nav = (page: Page, scene: string) => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { pianoNavigator: { now: Nav } }).pianoNavigator.now, scene);

async function key(page: Page, midi: number): Promise<void> {
  await page.waitForTimeout(300);
  await page.evaluate((m) => window.__virtualDevice!.press(m, 70), midi);
  await page.waitForTimeout(60);
  await page.evaluate((m) => window.__virtualDevice!.release(m), midi);
}

async function call(page: Page, scene: string): Promise<void> {
  await page.waitForTimeout(800);
  await page.evaluate(([low, next]) => { const d = window.__virtualDevice!; d.press(low!, 70); d.press(next!, 70); d.release(next!); d.release(low!); }, [LOW, NEXT]);
  await expect.poll(async () => (await nav(page, scene)).open).toBe(true);
}

/** Chooses the thing of this name, turning the pages with the highest key until it is there. */
async function choose(page: Page, scene: string, name: RegExp): Promise<void> {
  const seen: string[] = [];
  for (let turn = 0; turn < 8; turn++) {
    const now = await nav(page, scene);
    seen.push(...Object.values(now.on));
    const hit = Object.entries(now.on).find(([, label]) => name.test(label));
    if (hit) return key(page, Number(hit[0]));
    if (now.pages < 2) break;
    await key(page, HIGH);
    await expect.poll(async () => { const next = await nav(page, scene); return next.open && next.page !== now.page; }).toBe(true);
  }
  throw new Error(`nothing called ${name} on the notes of ${scene}: ${seen.join(', ')}`);
}

const shot = async (page: Page, name: string): Promise<void> => {
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` });
};

const practice = (page: Page) => page.evaluate(() => {
  const s = window.__game.scene.getScene('practice') as unknown as { playSession: { controller: { getState(): { awaiting: number[]; mistakes?: number } } }; clickOn: boolean; sys: { isPaused(): boolean } };
  const state = s.playSession.controller.getState() as unknown as Record<string, unknown>;
  return { awaiting: s.playSession.controller.getState().awaiting, state: JSON.stringify(state), click: s.clickOn, paused: s.sys.isPaused() };
});

test('ft_1_90.AC10 ft_1_90.AC11 in Wait mode the call and the choices are no wrong notes, the click is switched and the piece is left by the piano', async ({ page }) => {
  const errors = await openGame(page);
  await openPiece(page, 'Hot Cross Buns');
  await waitForScene(page, 'practice');
  await letGameRun(page, 5, 50);
  const before = await practice(page);
  await call(page, 'practice');
  await letGameRun(page, 3, 50);
  await shot(page, '10-practice');
  expect((await practice(page)).paused).toBe(true);
  // the lowest key puts the notes away, and the piece stands where it was
  await key(page, LOW);
  await expect.poll(async () => (await practice(page)).paused).toBe(false);
  expect(await practice(page)).toEqual(before);
  await call(page, 'practice');
  expect({ ...await practice(page), paused: false }).toEqual(before);
  await choose(page, 'practice', /click|metronome|beat/i);
  await letGameRun(page, 8, 50);
  if ((await nav(page, 'practice')).open) {
    // the Beat group: its choices are on the notes too
    await shot(page, '11-practice-group');
    await choose(page, 'practice', /click|metronome/i);
  }
  await expect.poll(async () => (await practice(page)).click).toBe(!before.click);
  expect((await practice(page)).awaiting).toEqual(before.awaiting);
  // the lowest key closes the group, then puts the notes away
  await key(page, LOW);
  await expect.poll(async () => Object.keys((await nav(page, 'practice')).on).length).toBeGreaterThan(3);
  expect((await practice(page)).paused).toBe(true);
  await key(page, LOW);
  await expect.poll(async () => (await practice(page)).paused).toBe(false);
  await call(page, 'practice');
  await letGameRun(page, 3, 50);
  await shot(page, '13-practice-first-page');
  // the note of the way out may be the piece's own: once only shows it
  await choose(page, 'practice', /^back|room|pieces/i);
  await letGameRun(page, 5, 50);
  expect((await nav(page, 'practice')).open).toBe(true);
  await choose(page, 'practice', /^back|room|pieces/i);
  await expect.poll(async () => (await activeScenes(page)).includes('practice')).toBe(false);
  expectNoErrors(errors);
});

test('ft_1_90.AC10 ft_1_90.AC11 a trainer costs no life for the call, waits under the notes, and is left by the piano', async ({ page }) => {
  const errors = await openGame(page);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'profile');
  await openFromStand(page, 'Note names');
  await waitForScene(page, 'noteTrainer');
  const round = () => page.evaluate(() => { const { lives, target } = (window.__game.scene.getScene('noteTrainer') as unknown as { round: { lives: number; target: number } }).round; return { lives, target }; });
  const before = await round();
  await call(page, 'noteTrainer');
  await letGameRun(page, 3, 50);
  await shot(page, '12-note-trainer');
  // three keys that stand on nothing: the student plays again, and these are still no answers
  await page.waitForTimeout(300);
  for (const midi of [41, 43, 45]) await page.evaluate((m) => { window.__virtualDevice!.press(m, 70); window.__virtualDevice!.release(m); }, midi);
  await expect.poll(async () => (await nav(page, 'noteTrainer')).open).toBe(false);
  expect(await round()).toEqual(before);
  await letGameRun(page, 5, 50);
  await page.evaluate((m) => { window.__virtualDevice!.press(m, 70); window.__virtualDevice!.release(m); }, before.target);
  await expect.poll(round).not.toEqual(before);
  expect((await round()).lives).toBe(before.lives);
  await call(page, 'noteTrainer');
  await choose(page, 'noteTrainer', /back|room/i);
  await choose(page, 'noteTrainer', /back|room/i);
  await waitForScene(page, 'profile');
  expectNoErrors(errors);
});

test('ft_1_90.AC11 the tempo is stepped twice with the notes still up, then the piece goes on', async ({ page }) => {
  const errors = await openGame(page);
  await openPiece(page, 'Hot Cross Buns');
  await waitForScene(page, 'practice');
  await letGameRun(page, 5, 50);
  const percent = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { percent: number }).percent);
  const before = await percent();
  await call(page, 'practice');
  await choose(page, 'practice', /^-$/);
  await expect.poll(percent).toBeLessThan(before);
  const once = await percent();
  await expect.poll(async () => (await nav(page, 'practice')).open).toBe(true);
  await choose(page, 'practice', /^-$/);
  await expect.poll(percent).toBeLessThan(once);
  await expect.poll(async () => (await nav(page, 'practice')).open).toBe(true);
  await key(page, LOW);
  await expect.poll(async () => (await practice(page)).paused).toBe(false);
  const [note] = (await practice(page)).awaiting;
  const midi = await page.evaluate((i) => (window.__game.scene.getScene('practice') as unknown as { chart: { notes: { midi: number }[] } }).chart.notes[i!]!.midi, note);
  await letGameRun(page, 5, 50);
  await key(page, midi);
  await expect.poll(async () => (await practice(page)).awaiting).not.toEqual([note]);
  expectNoErrors(errors);
});

test('ft_1_90.AC10 ft_1_90.AC11 in Tempo mode the clock of the pass left does not run on when a thing is chosen: nothing is missed', async ({ page }) => {
  const errors = await openGame(page);
  await page.evaluate(() => window.__game.registry.get('context').profiles.updatePlaySettings({ mode: 'tempo' }));
  await openPiece(page, 'Hot Cross Buns');
  await waitForScene(page, 'practice');
  await letGameRun(page, 5, 50);
  await call(page, 'practice');
  // the pass under the notes, watched: its judge may not be moved on any more
  await page.evaluate(() => {
    const { playSession } = window.__game.scene.getScene('practice') as unknown as { playSession: { advance(ms: number): void } };
    const w = window as unknown as { __advanced: number };
    const advance = playSession.advance.bind(playSession);
    w.__advanced = 0;
    playSession.advance = (ms) => { w.__advanced += 1; advance(ms); };
  });
  const before = (await practice(page)).click;
  await choose(page, 'practice', /click|metronome|beat/i);
  await letGameRun(page, 8, 50);
  if ((await nav(page, 'practice')).open) await choose(page, 'practice', /click|metronome/i);
  await expect.poll(async () => (await practice(page)).click).toBe(!before);
  expect(await page.evaluate(() => (window as unknown as { __advanced: number }).__advanced)).toBe(0);
  if ((await practice(page)).paused) {
    await key(page, LOW);
    await key(page, LOW);
  }
  await expect.poll(async () => (await practice(page)).paused).toBe(false);
  await expect.poll(async () => (await activeScenes(page))).toContain('practice');
  expectNoErrors(errors);
});
