// Covers ft_1_84.AC10 to AC13 on the screen: the trial part's marks on the plaza's shed, for a power user.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { becomePowerUser, buttonPoint, clickButton, expectNoErrors, letGameRun, openGame, playAtPace, sceneButton, sceneTexts, waitForScene } from './helpers';

const MARKS = 'There are marks here.', FURTHER = 'There is nothing further on yet.';
const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await letGameRun(page, 5, 100);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
type View = { phase: string; again: boolean; marks: ReadonlyMap<number, unknown>; lit: number[]; chart: { notes: { midi: number; tick: number }[] }; session: { controller: unknown } | null };
const snap = (page: Page) => page.evaluate(() => {
  const { phase, again, marks, lit, chart } = window.__game.scene.getScene('storyPuzzle') as unknown as View;
  return { phase, again, met: marks.size, lit, notes: chart.notes.map(({ midi, tick }) => ({ midi, tick })) };
});
const plaza = async (page: Page) => {
  await page.evaluate(() => { for (const s of window.__game.scene.getScenes(true)) window.__game.scene.stop(s.scene.key); window.__game.scene.start('plaza'); });
  await waitForScene(page, 'plaza');
};
/** The ways out and puzzles whose sign shows now. */
const signs = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('plaza') as unknown as { shownArrows: string[] }).shownArrows);
const press = async (page: Page, scene: string, label: string) => {
  await expect.poll(() => sceneButton(page, scene, label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, scene, await sceneButton(page, scene, label));
};
const saying = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('plaza') as unknown as { lookingAt: string | null }).lookingAt);
/** The room of a new player who is a power user. */
const open = async (page: Page) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  return errors;
};

test.describe('a puzzle of the adventure (ft_1_84)', () => {
  test('ft_1_84.AC10 ft_1_84.AC11 ft_1_84.AC13 a small lamp shows the marks a bar at a time, they stay shut for even taps and open for the rhythm, on any key', async ({ page }) => {
    const errors = await open(page);
    await becomePowerUser(page);
    await plaza(page);
    // under the pointer the place shows that something is played there
    await expect.poll(() => sceneButton(page, 'plaza', MARKS)).toBeGreaterThanOrEqual(0);
    const at = await buttonPoint(page, 'plaza', await sceneButton(page, 'plaza', MARKS));
    await page.mouse.move(at.x, at.y);
    await expect.poll(() => signs(page)).toContain('shed-marks');
    await shot(page, '1-plaza');
    await press(page, 'plaza', MARKS);
    await waitForScene(page, 'storyPuzzle');
    expect(await sceneTexts(page, 'storyPuzzle')).toContain(MARKS);
    const first = await snap(page);
    expect(first).toMatchObject({ phase: 'play', lit: [0] });
    // by itself the lamp goes on to the next bar
    await expect.poll(() => snap(page).then((s) => s.lit), { timeout: 8000 }).toEqual([1]);
    await shot(page, '2-small-lamp');
    // a press on a dark bar moves the lamp there, and it stays
    const lit = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('storyPuzzle') as unknown as View & { buttons: { options: { label: string; onClick(): void } }[] }, before = scene.lit[0]!;
      scene.buttons.find((b) => b.options.label === 'Hold the lamp over this bar')!.options.onClick();
      return [before, scene.lit[0]!];
    });
    expect(lit[1]).toBe(1 - lit[0]!);
    await page.waitForTimeout(3500);
    expect((await snap(page)).lit).toEqual([lit[1]]);
    const taps = first.notes.map((n) => ({ ...n, midi: 60 }));
    await playAtPace(page, taps.map((n, i) => ({ ...n, tick: i * 480 })), 400);
    // all of it stands lit with what the taps met, then it waits for its first note
    expect(await snap(page)).toMatchObject({ phase: 'shut', lit: [0, 1] });
    await shot(page, '2-shut');
    await expect.poll(() => snap(page).then((s) => s.again)).toBe(true);
    expect(await snap(page)).toMatchObject({ phase: 'play', lit: [0] });
    await shot(page, '3-again');
    // left and opened again, it starts without the marks of the last visit
    await press(page, 'storyPuzzle', 'Back');
    await waitForScene(page, 'plaza');
    await press(page, 'plaza', MARKS);
    await waitForScene(page, 'storyPuzzle');
    expect(await snap(page)).toMatchObject({ phase: 'play', again: false, met: 0 });
    await playAtPace(page, taps.slice(0, 2), 400);
    await shot(page, '4-playing');
    await press(page, 'storyPuzzle', 'From the first note again');
    await playAtPace(page, taps, 400);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('open');
    // back on the plaza what comes next is there, and it stays solved
    await waitForScene(page, 'plaza');
    await expect.poll(() => saying(page)).toBe('shed-marks');
    await shot(page, '5-open');
    await expect.poll(() => sceneButton(page, 'plaza', FURTHER)).toBeGreaterThanOrEqual(0);
    expect(await sceneButton(page, 'plaza', MARKS)).toBe(-1);
    await press(page, 'plaza', FURTHER);
    await expect.poll(() => saying(page)).toBe('trial-end');
    await shot(page, '6-wait');
    await plaza(page);
    await expect.poll(() => sceneButton(page, 'plaza', FURTHER)).toBeGreaterThanOrEqual(0);
    expectNoErrors(errors);
  });

  test('ft_1_84.AC13 a student does not meet a part that is not open', async ({ page }) => {
    const errors = await open(page);
    await plaza(page);
    await letGameRun(page, 5, 100);
    expect(await signs(page)).not.toContain('shed-marks');
    for (const label of [MARKS, FURTHER]) expect(await sceneButton(page, 'plaza', label)).toBe(-1);
    expectNoErrors(errors);
  });
});
