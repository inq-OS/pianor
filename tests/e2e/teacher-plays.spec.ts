import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, clickButton, expectNoErrors, openGame, openPiece, playWithVirtualPiano, sceneButton, waitForScene } from './helpers';

/** The teacher plays (ft_1_26.AC13): with the hat on the strip lit, nothing played is judged, counted or saved. */

const HAT = 'Teacher plays';
type Practice = {
  teacherPlays: boolean; hatButton: { options: { active?: boolean } }; percent: number; leaving: boolean;
  startData: { teacherPlays?: boolean };
  transport: { started: boolean } | null;
  playSession: { controller: { getState(): { stepIndex: number; done: boolean; lastJudged: unknown } }; staffView: { teacherPlays: boolean } };
  learn: { run: { firstBar: number; lastBar: number } } | null;
};
const look = (page: Page) => page.evaluate(() => {
  const s = window.__game.scene.getScene('practice') as unknown as Practice;
  // the strip's hat is lit with the state
  if (s.hatButton.options.active !== s.teacherPlays) throw new Error('the hat on the strip does not show whose turn it is');
  return { hat: s.teacherPlays, onStaff: s.playSession.staffView.teacherPlays, step: s.playSession.controller.getState().stepIndex, started: s.transport?.started ?? null };
});
const pressHat = async (page: Page) => clickButton(page, 'practice', await sceneButton(page, 'practice', HAT));
/** The bar plays kept for the piece, as [bar, notes right the first time, notes]. */
const kept = (page: Page, id = 'little-steps') => page.evaluate((piece) =>
  (window.__game.registry.get('context').profiles.practiceFor(piece) as { bar: number; firstTry: number; notes: number }[]).map((b) => [b.bar, b.firstTry, b.notes]), id);
const shoot = async (page: Page, name: string) => {
  if (process.env.PREVIEW_DIR) await page.screenshot({ path: `${process.env.PREVIEW_DIR}/${name}.png` });
};
const WRONG = [61, 72, 48, 66, 90, 61, 63];

test.describe('the teacher plays (ft_1_26.AC13)', () => {
  test('ft_1_26.AC13 in Wait mode the staff stays at the student\'s note, and the student\'s bars are kept as if nobody else had played', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await playWithVirtualPiano(page, LITTLE_STEPS.slice(0, 5));
    await expect.poll(async () => (await look(page)).step).toBe(5);
    await pressHat(page);
    await expect.poll(() => look(page)).toEqual({ hat: true, onStaff: true, step: 5, started: null });
    await shoot(page, 'teacher-plays-wait');
    // the whole piece, and keys that are not in it
    await playWithVirtualPiano(page, [...LITTLE_STEPS, ...WRONG]);
    await page.waitForTimeout(400);
    expect(await look(page)).toEqual({ hat: true, onStaff: true, step: 5, started: null });
    expect((await kept(page)).length).toBe(1);
    await pressHat(page);
    await expect.poll(() => look(page)).toEqual({ hat: false, onStaff: false, step: 5, started: null });
    // the teacher's time is no gap of the student's: the note after it is right with nothing said of its rhythm
    await playWithVirtualPiano(page, [LITTLE_STEPS[5]!]);
    await expect.poll(async () => (await look(page)).step).toBe(6);
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as Practice).playSession.controller.getState().lastJudged)).toMatchObject({ verdict: 'correct', intervalErrorMs: null });
    await playWithVirtualPiano(page, LITTLE_STEPS.slice(6));
    await expect.poll(async () => (await kept(page)).length).toBe(4);
    expect((await kept(page)).every(([, right, notes]) => right === notes)).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_26.AC13 in Tempo mode no clock judges the bars the teacher plays over, and the student starts the run anew', async ({ page }) => {
    await openGame(page);
    await page.evaluate(() => window.__game.registry.get('context').profiles.updatePlaySettings({ mode: 'tempo' }));
    await openPiece(page, 'Little Steps');
    await playWithVirtualPiano(page, [60]);
    await expect.poll(async () => (await look(page)).started).toBe(true);
    await pressHat(page);
    await expect.poll(async () => (await look(page)).hat).toBe(true);
    // longer than the count-in and the piece's first bars
    await page.waitForTimeout(6000);
    await playWithVirtualPiano(page, WRONG);
    expect(await kept(page)).toEqual([]);
    expect(await look(page)).toMatchObject({ hat: true, step: 0 });
    await pressHat(page);
    await expect.poll(async () => (await look(page)).started).toBe(false);
    expect(await look(page)).toMatchObject({ hat: false, onStaff: false });
    await playWithVirtualPiano(page, [60]);
    await expect.poll(async () => (await look(page)).started).toBe(true);
  });

  test('ft_1_26.AC13 the hat stays lit through a change of tempo and over the circle of fifths; Start again is the student\'s turn', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await pressHat(page);
    await clickButton(page, 'practice', await sceneButton(page, 'practice', '-'));
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as Practice).percent)).toBeLessThan(100);
    await expect.poll(async () => (await look(page)).hat).toBe(true);
    await playWithVirtualPiano(page, WRONG);
    expect(await look(page)).toMatchObject({ hat: true, onStaff: true, step: 0 });
    await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { openCircle(): void }).openCircle());
    await waitForScene(page, 'circle');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'practice');
    await playWithVirtualPiano(page, LITTLE_STEPS.slice(0, 3));
    await page.waitForTimeout(300);
    expect(await look(page)).toMatchObject({ hat: true, step: 0 });
    // a start from bar 1 is the teacher's setting too
    await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startFrom(bar: number): void }).startFrom(0));
    await page.waitForTimeout(500);
    expect(await look(page)).toMatchObject({ hat: true, onStaff: true, step: 0 });
    // nine actions stand in the strip, More among them
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice').buttons as { options: { label: string } }[]).filter((b) => b.options.label === 'More').length)).toBe(1);
    await clickButton(page, 'practice', await sceneButton(page, 'practice', 'Start again'));
    await expect.poll(async () => (await look(page)).hat).toBe(false);
    await playWithVirtualPiano(page, LITTLE_STEPS.slice(0, 3));
    await expect.poll(async () => (await look(page)).step).toBe(3);
    expectNoErrors(errors);
  });

  test('ft_1_26.AC13 a learning run is not ended by the teacher\'s keys and is asked again from its start, so no pause is measured', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&learn=1');
    await page.evaluate(() => (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: object): void } }).scene.start('practice', { chartId: 'little-steps', learn: true }));
    await waitForScene(page, 'practice');
    const progress = () => page.evaluate(() => JSON.stringify(window.__game.registry.get('context').profiles.learnProgressOf('little-steps')));
    const before = await progress();
    await playWithVirtualPiano(page, [LITTLE_STEPS[0]!]);
    await expect.poll(async () => (await look(page)).step).toBe(1);
    await pressHat(page);
    await playWithVirtualPiano(page, WRONG);
    await page.waitForTimeout(400);
    expect(await look(page)).toMatchObject({ hat: true, onStaff: true, step: 1 });
    expect(await progress()).toBe(before);
    await shoot(page, 'teacher-plays-learn');
    await pressHat(page);
    await expect.poll(() => look(page)).toMatchObject({ hat: false, onStaff: false, step: 0 });
    expect(await progress()).toBe(before);
    await playWithVirtualPiano(page, LITTLE_STEPS.slice(0, 2));
    await expect.poll(async () => (await look(page)).step).toBe(2);
    expect(await kept(page)).toEqual([]);
    expectNoErrors(errors);
  });
});
