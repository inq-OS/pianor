// Covers ft_1_90.AC10 and AC11: practice and the trainers from the piano's own keys, with the play waiting and nothing judged.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { call, choose, key, LOW, nav, shot } from './pianoKeys';
import { activeScenes, expectNoErrors, letGameRun, openFromStand, openGame, openPiece, waitForScene } from './helpers';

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
  // the tempo's button opens its bar, whose minus and plus have notes
  await choose(page, 'practice', /^\d+%$/);
  await expect.poll(async () => Object.values((await nav(page, 'practice')).on)).toContain('-');
  await choose(page, 'practice', /^-$/);
  await expect.poll(percent).toBeLessThan(before);
  const once = await percent();
  await expect.poll(async () => (await nav(page, 'practice')).open).toBe(true);
  await choose(page, 'practice', /^-$/);
  await expect.poll(percent).toBeLessThan(once);
  await expect.poll(async () => (await nav(page, 'practice')).open).toBe(true);
  // the lowest key closes the bar, then puts the notes away
  await key(page, LOW);
  await expect.poll(async () => Object.values((await nav(page, 'practice')).on)).toContain('Start again');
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
  // the Beat group opens, its choices on the notes; it stays open after the click is switched, so its notes come up again
  const inGroup = () => expect.poll(async () => Object.values((await nav(page, 'practice')).on)).toContain('Click');
  await choose(page, 'practice', /^Beat$/);
  await inGroup();
  await choose(page, 'practice', /^Click$/);
  await expect.poll(async () => (await practice(page)).click).toBe(!before);
  expect(await page.evaluate(() => (window as unknown as { __advanced: number }).__advanced)).toBe(0);
  await inGroup();
  // the lowest key closes the group, then puts the notes away
  await key(page, LOW);
  await expect.poll(async () => Object.values((await nav(page, 'practice')).on)).toContain('Start again');
  await key(page, LOW);
  await expect.poll(async () => (await practice(page)).paused).toBe(false);
  await expect.poll(async () => (await activeScenes(page))).toContain('practice');
  expectNoErrors(errors);
});
