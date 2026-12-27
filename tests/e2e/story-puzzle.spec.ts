// Covers ft_1_84.AC10 to AC13 on the screen: the trial part's marks on the plaza's shed, for a power user.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { becomePowerUser, buttonPoint, clickButton, expectNoErrors, letGameRun, openGame, playAtPace, sceneButton, sceneTexts, waitForScene } from './helpers';

const MARKS = 'There are marks here.', KNOCKING = 'It waits for this rhythm.', FURTHER = 'There is nothing further on yet.';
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
/** The puzzle `id` of the plaza opened by itself. */
const puzzle = async (page: Page, id: string) => {
  await page.evaluate((name) => { for (const s of window.__game.scene.getScenes(true)) window.__game.scene.stop(s.scene.key); window.__game.scene.start('storyPuzzle', { puzzle: name, scene: 'plaza' }); }, id);
  await waitForScene(page, 'storyPuzzle');
};
const sounding = (page: Page) => page.evaluate(() => {
  const { listenAlong, knocked } = window.__game.scene.getScene('storyPuzzle') as unknown as { listenAlong: { isPlaying: boolean } | null; knocked: number | null };
  return { knocks: window.__game.registry.get('context').audio.metronome.running as boolean, counted: knocked, plays: listenAlong?.isPlaying ?? false };
});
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
    await expect.poll(() => sceneButton(page, 'plaza', KNOCKING)).toBeGreaterThanOrEqual(0);
    expect(await sceneButton(page, 'plaza', MARKS)).toBe(-1);
    await plaza(page);
    await expect.poll(() => sceneButton(page, 'plaza', KNOCKING)).toBeGreaterThanOrEqual(0);
    expectNoErrors(errors);
  });

  test('ft_1_84.AC14 ft_1_84.AC15 the mallet knocks the beat, the shell sounds the notes until a key is played; the tools lie in the backpack; behind them all the story waits', async ({ page }) => {
    const errors = await open(page);
    await becomePowerUser(page);
    // the marks before them are solved already
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as unknown as { profiles: { profile: { id: string }; worldOf(id: string): Promise<{ flags: string[] }>; saveWorld(id: string, world: object): Promise<unknown> } }, { id } = profiles.profile;
      const world = await profiles.worldOf(id);
      await profiles.saveWorld(id, { ...world, flags: [...world.flags, 'story.shed-marks'] });
    });
    await puzzle(page, 'shed-knock');
    // by itself as the screen opens, one bar from a small mallet, and again at a press
    await expect.poll(() => sounding(page)).toMatchObject({ knocks: true });
    // its beats are counted in dots beside it, and go out with it
    await expect.poll(() => sounding(page).then((s) => s.counted), { intervals: [50] }).toBeGreaterThanOrEqual(1);
    await shot(page, '7-mallet');
    await expect.poll(() => sounding(page), { timeout: 15_000 }).toMatchObject({ knocks: false, counted: null });
    await press(page, 'storyPuzzle', 'Knock the beat with the mallet');
    await expect.poll(() => sounding(page)).toMatchObject({ knocks: true });
    const rhythm = (await snap(page)).notes.map((n) => ({ ...n, midi: 60 }));
    await playAtPace(page, rhythm, 400);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('open');
    expect(await sounding(page)).toMatchObject({ knocks: false });
    await waitForScene(page, 'plaza');

    await puzzle(page, 'shed-sound');
    await expect.poll(() => sounding(page)).toMatchObject({ plays: true });
    await shot(page, '8-shell');
    const { notes } = await snap(page);
    await playAtPace(page, notes.slice(0, 1), 400);
    expect(await sounding(page)).toMatchObject({ plays: false });
    await playAtPace(page, notes.slice(1), 400);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('open');
    await waitForScene(page, 'plaza');

    expect(await page.evaluate(() => (window.__game.scene.getScene('plaza') as unknown as { backpackItems(): { tooltip: string }[] }).backpackItems().map((i) => i.tooltip).slice(0, 3))).toEqual(['Lamp (0/3)', 'Mallet (0/3)', 'Shell (0/3)']);
    if (SHOTS) {
      await press(page, 'plaza', 'Backpack');
      await shot(page, '9-backpack');
      await press(page, 'plaza', 'Backpack');
    }
    await press(page, 'plaza', FURTHER);
    await expect.poll(() => saying(page)).toBe('trial-end');
    await shot(page, '6-wait');
    expectNoErrors(errors);
  });

  test('ft_1_84.AC13 a student does not meet a part that is not open', async ({ page }) => {
    const errors = await open(page);
    await plaza(page);
    await letGameRun(page, 5, 100);
    expect(await signs(page)).not.toContain('shed-marks');
    expect(await page.evaluate(() => (window.__game.scene.getScene('plaza') as unknown as { backpackItems(): object[] }).backpackItems())).toEqual([]);
    for (const label of [MARKS, FURTHER]) expect(await sceneButton(page, 'plaza', label)).toBe(-1);
    expectNoErrors(errors);
  });
});
