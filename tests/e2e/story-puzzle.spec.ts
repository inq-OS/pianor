// Covers ft_1_84.AC10 to AC19 on the screen: the trial part on the plaza, for a power user.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { becomePowerUser, buttonPoint, clickButton, expectNoErrors, letGameRun, openGame, playAtPace, sceneButton, sceneTexts, waitForScene } from './helpers';
import { call, choose, key, LOW, nav } from './pianoKeys';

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
/** These puzzles are behind the player. */
const solved = (page: Page, ...puzzles: string[]) => page.evaluate(async (ids) => {
  const { profiles } = window.__game.registry.get('context') as unknown as { profiles: { profile: { id: string }; worldOf(id: string): Promise<{ flags: string[] }>; saveWorld(id: string, world: object): Promise<unknown> } }, { id } = profiles.profile;
  const world = await profiles.worldOf(id);
  await profiles.saveWorld(id, { ...world, flags: [...world.flags, ...ids.map((one) => `story.${one}`)] });
}, puzzles);
/** What the tools put on the staff now: their marks by name, the fingers and the notes left out. */
const helped = (page: Page) => page.evaluate(() => {
  const scene = window.__game.scene.getScene('storyPuzzle') as unknown as { chart: { notes: { finger?: number }[] }; session: { staffView: { hidden: ReadonlySet<number> } }; tune: { at: number; bookmark: number } | null; children: { list: Phaser.GameObjects.GameObject[] } };
  const names: string[] = [], walk = (list: Phaser.GameObjects.GameObject[]) => { for (const o of list) { if (/^puzzle[A-Z]/.test(o.name) && o.name !== 'puzzleMarks') names.push(o.name); walk((o as Phaser.GameObjects.Container).list ?? []); } };
  walk(scene.children.list);
  return { names, fingers: scene.chart.notes.filter((n) => n.finger !== undefined).length, hidden: [...scene.session.staffView.hidden], line: scene.tune?.at ?? null, bookmark: scene.tune?.bookmark ?? null };
});
/** Keys one after another, in no hurry. */
const keys = async (page: Page, ...midis: number[]) => {
  for (const midi of midis) {
    await page.evaluate((m) => { window.__virtualDevice!.press(m, 80); }, midi);
    await page.waitForTimeout(120);
    await page.evaluate((m) => { window.__virtualDevice!.release(m); }, midi);
    await page.waitForTimeout(60);
  }
};
const phase = (page: Page) => snap(page).then((s) => s.phase);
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
    // the marks before them are solved already, and the puzzles elsewhere on the plaza
    await solved(page, 'shed-marks', 'net-reach', 'bunting-chords', 'bunting-tune');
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
      // the scene afresh: a bag still closing takes its things off the list of buttons between finding one and pressing it
      await plaza(page);
    }
    await press(page, 'plaza', FURTHER);
    await expect.poll(() => saying(page)).toBe('trial-end');
    await shot(page, '6-wait');
    expectNoErrors(errors);
  });

  test('ft_1_84.AC16 ft_1_84.AC17 the rope ties a long reach and gives the first bar its fingers, the flags write out the first chords; both open for what is written', async ({ page }) => {
    const errors = await open(page);
    await becomePowerUser(page);
    await plaza(page);
    await press(page, 'plaza', 'It waits for long reaches.');
    await waitForScene(page, 'storyPuzzle');
    await expect.poll(() => helped(page)).toMatchObject({ names: ['puzzleTool', 'puzzleRope:2'], fingers: 4 });
    await shot(page, 'rope-small');
    await keys(page, 60, 62, 60, 69, 67, 64, 72, 60);
    await expect.poll(() => phase(page)).toBe('open');
    await waitForScene(page, 'plaza');

    await press(page, 'plaza', 'It waits for these chords.');
    await waitForScene(page, 'storyPuzzle');
    // C and F stand written out; of G and C only the root is there
    await expect.poll(() => helped(page).then((h) => h.hidden)).toEqual([7, 8, 10, 11]);
    // and dots under their names say how many keys each asks for
    expect((await helped(page)).names.filter((name) => name.startsWith('puzzleKeys'))).toEqual(['puzzleKeys:1920', 'puzzleKeys:2880']);
    await shot(page, 'flags-small');
    await keys(page, 60, 64, 67, 65, 69, 72, 67);
    // two wrong keys at the G write it out
    await keys(page, 72);
    await expect.poll(() => helped(page).then((h) => h.hidden)).toEqual([7, 8, 10, 11]);
    await keys(page, 72);
    await expect.poll(() => helped(page).then((h) => h.hidden)).toEqual([10, 11]);
    await shot(page, 'flags-written-out');
    await keys(page, 71, 74, 60, 64, 67);
    expect(await phase(page)).toBe('shut');
    expect(await helped(page).then((h) => h.hidden)).toEqual([]);
    await expect.poll(() => snap(page).then((s) => s.again)).toBe(true);
    await keys(page, 60, 64, 67, 65, 69, 72, 67, 71, 74, 60, 64, 67);
    await expect.poll(() => phase(page)).toBe('open');
    await waitForScene(page, 'plaza');
    expectNoErrors(errors);
  });

  test('ft_1_84.AC18 a whole tune is played line by line, and after a line with too many wrong keys the book opens at its bookmark', async ({ page }) => {
    const errors = await open(page);
    await becomePowerUser(page);
    await plaza(page);
    await press(page, 'plaza', 'It waits for a whole tune.');
    await waitForScene(page, 'storyPuzzle');
    await expect.poll(() => helped(page)).toMatchObject({ names: ['puzzleTool'], line: 0, bookmark: 0 });
    await shot(page, 'book-start');
    const tune = (await snap(page)).notes.map((n) => n.midi), half = tune.length / 2;
    await keys(page, ...tune.slice(0, half));
    await expect.poll(() => helped(page)).toMatchObject({ line: 1, bookmark: 1 });
    await keys(page, 61, 61, 63, ...tune.slice(half));
    expect(await phase(page)).toBe('shut');
    // all of it is green, so a sign of its own says that it is played again
    await expect.poll(() => helped(page).then((h) => h.names)).toContain('puzzleMark:shut');
    await shot(page, 'book-shut');
    await expect.poll(() => snap(page).then((s) => s.again)).toBe(true);
    await expect.poll(() => helped(page).then((h) => h.names)).toContain('puzzleBookmark');
    // the sign that it is played again stands at the bookmark's line, not at the piece's first note
    const { ribbon, again, line } = await page.evaluate(() => {
      const found = new Map<string, number>(), walk = (list: Phaser.GameObjects.GameObject[]) => { for (const o of list) { found.set(o.name, (o as Phaser.GameObjects.Image).y); walk((o as Phaser.GameObjects.Container).list ?? []); } };
      walk(window.__game.scene.getScene('storyPuzzle').children.list);
      const { session, px } = window.__game.scene.getScene('storyPuzzle') as unknown as { session: { layout: { systems: { topLineY: number }[] } }; px: { scale: number } }, [first, second] = session.layout.systems;
      return { ribbon: found.get('puzzleBookmark')!, again: found.get('puzzleMark:again')!, line: (second!.topLineY - first!.topLineY) / px.scale };
    });
    expect(again).toBeGreaterThan(ribbon - line);
    expect(again).toBeLessThan(ribbon + line);
    await shot(page, 'book-bookmark');
    await keys(page, ...tune.slice(half));
    await expect.poll(() => phase(page)).toBe('open');
    await waitForScene(page, 'plaza');
    await plaza(page);
    expect(await sceneButton(page, 'plaza', 'It waits for a whole tune.')).toBe(-1);
    expectNoErrors(errors);
  });

  for (const id of ['shed-marks', 'shed-sound', 'net-reach', 'bunting-chords', 'bunting-tune']) {
    test(`ft_1_84.AC19 out of the puzzle ${id} by the piano's own keys`, async ({ page }) => {
      const errors = await open(page);
      await becomePowerUser(page);
      await puzzle(page, id);
      await call(page, 'storyPuzzle');
      await shot(page, `out-${id}`);
      // the calling keys are no tap and no note of the puzzle
      expect(await page.evaluate(() => (window.__game.scene.getScene('storyPuzzle') as unknown as { judged: object[] }).judged.length)).toBe(0);
      // the lowest key goes on with the puzzle, the way out takes its note twice
      await key(page, LOW);
      await expect.poll(() => nav(page, 'storyPuzzle').then((n) => n.open)).toBe(false);
      await call(page, 'storyPuzzle');
      await choose(page, 'storyPuzzle', /^Back$/);
      await choose(page, 'storyPuzzle', /^Back$/);
      await waitForScene(page, 'plaza');
      expectNoErrors(errors);
    });
  }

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
