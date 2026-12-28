// Covers ft_0_15.AC1, ft_0_15.AC2, ft_0_15.AC5, ft_0_15.AC8.
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, openPiece, pickChoice, playStepsWithKeys, playStepsWithVirtualPiano, results, sceneButton, sceneTexts, showMenuPageWith, toScoreScreen, totalXp, useOneLine, waitForScene } from './helpers';
import { TARGET_VIEW } from './targetView';

/** Level-4 and level-5 pieces are open to every player: levels lock no piece (ft_1_13.AC3). */
const OPEN = '?device=virtual';

/**
 * Both Hands: RH C2 E2 | G4 | F2 D2 | C4 | E2 G2 | G2 E2 | F E D C | C4 over LH C,4 | E,2 G,2 | G,4 | C,4 | C,2 G,2 | E,2 C,2 | G,4 | C,4.
 * Each inner array is what the student plays at one moment: [RH + LH] or one hand alone.
 */
const BOTH_HANDS: number[][] = [
  [60, 48], [64], [67, 52], [55], [65, 55], [62], [60, 48],
  [64, 48], [67, 55], [67, 52], [64, 48],
  [65, 55], [64], [62], [60],
  [60, 48],
];
const BOTH_HANDS_NOTES = 26;
const BOTH_HANDS_TWO_HAND_NOTES = 20;

/** Take Turns (`tests/fixtures/e2e/pieces/take-turns`, made for these tests): RH C D E F | G2 E2 | F E D C | rest x3, then the left hand answers an octave down. */
const TAKE_TURNS: number[][] = [
  [60], [62], [64], [65], [67], [64], [65], [64], [62], [60],
  [48], [50], [52], [53], [55], [52], [53], [52], [50], [48],
];

const practice = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice');
    const state = scene.playSession.controller.getState();
    const layout = scene.playSession.staffView.layout;
    return {
      awaiting: state.awaiting as number[],
      awaitingMidi: (state.awaiting as number[]).map((i) => scene.chart.notes[i].midi as number).sort((a: number, b: number) => a - b),
      stepIndex: state.stepIndex as number,
      staves: layout.systems[0].staves.length as number,
      braces: layout.braces.length as number,
      systems: layout.systems.length as number,
      fits: layout.fits as boolean,
      staffSpace: layout.staffSpace as number,
      linesPerPage: layout.linesPerPage as number,
      lit: [...scene.playSession.staffView.cursors] as number[],
      wrong: [...scene.playSession.staffView.wrong] as number[],
    };
  });

test.describe('two hands on a grand staff', () => {
  test('both staves are drawn with a brace, and the cursor lights one note per hand', async ({ page }) => {
    const errors = await openGame(page, OPEN);
    await openPiece(page, 'Both Hands');
    const state = await practice(page);
    expect(state).toMatchObject({ staves: 2, fits: true });
    expect(state.braces).toBe(state.systems); // one brace for each system
    expect(state.awaitingMidi).toEqual([48, 60]);
    expect([...state.lit].sort()).toEqual([...state.awaiting].sort());
    expectNoErrors(errors);
  });

  test('hands together: the whole piece is played and earns the two-hands bonus', async ({ page }) => {
    const errors = await openGame(page, OPEN);
    await openPiece(page, 'Both Hands');
    await playStepsWithVirtualPiano(page, BOTH_HANDS);
    await toScoreScreen(page);
    const result = await results(page);
    expect(result).toMatchObject({ accuracy: 1, mistakes: 0, notes: BOTH_HANDS_NOTES });
    expect(await page.evaluate(() => window.__game.scene.getScene('results').result.bothHands)).toEqual({ notes: BOTH_HANDS_TWO_HAND_NOTES, together: BOTH_HANDS_TWO_HAND_NOTES });
    const multiplier = await page.evaluate(() => window.__game.scene.getScene('results').outcome?.events.find((e: { type: string }) => e.type === 'XpAwarded')?.xp.bothHandsMultiplier);
    expect(multiplier).toBeCloseTo(1.38, 2);
    expectNoErrors(errors);
  });

  test('a wrong key shows the key played, leaves both awaited notes black, does not stop the piece and costs the bonus for that step', async ({ page }) => {
    const errors = await openGame(page, OPEN);
    await openPiece(page, 'Both Hands');
    await playStepsWithVirtualPiano(page, [[61]]); // C#4, next to the awaited C4
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').playSession.wrongKey?.midi ?? null)).toBe(61);
    expect((await practice(page)).wrong).toEqual([]);
    expect((await practice(page)).stepIndex).toBe(0);
    expect(await page.evaluate(() => window.__game.scene.getScene('practice').playSession.staffView?.playedShown ?? null)).toMatch(/^C/); // ft_1_12.AC7: what was played, no sentence
    await playStepsWithVirtualPiano(page, BOTH_HANDS);
    await toScoreScreen(page);
    expect(await results(page)).toMatchObject({ mistakes: 1 });
    expect(await page.evaluate(() => window.__game.scene.getScene('results').result.bothHands)).toEqual({ notes: BOTH_HANDS_TWO_HAND_NOTES, together: BOTH_HANDS_TWO_HAND_NOTES - 2 });
    expectNoErrors(errors);
  });

  test('with the computer keyboard one octave down, pressing the pair of keys plays a two-hand step', async ({ page }) => {
    const errors = await openGame(page, '');
    await openPiece(page, 'Both Hands');
    await playStepsWithKeys(page, BOTH_HANDS);
    await toScoreScreen(page);
    expect(await results(page)).toMatchObject({ accuracy: 1, mistakes: 0 });
    expectNoErrors(errors);
  });

  test('on the on-screen keyboard two fingers at once (two pointers) play a two-hand step', async ({ page }) => {
    const errors = await openGame(page, '?keys=1');
    await openPiece(page, 'Both Hands');
    await page.evaluate(() => {
      const press = (id: number, midi: number) =>
        document.querySelector(`[data-testid="on-screen-keyboard"] [data-midi="${midi}"]`)!.dispatchEvent(new PointerEvent('pointerdown', { pointerId: id, bubbles: true }));
      press(1, 60);
      press(2, 48);
    });
    await expect.poll(async () => (await practice(page)).stepIndex).toBe(1);
    expectNoErrors(errors);
  });

  test('hands taking turns: whole-bar rests on the resting hand, and the piece plays to the end with no bonus', async ({ page }) => {
    const errors = await openGame(page, OPEN);
    await useOneLine(page);
    await openPiece(page, 'Take Turns');
    const turns = await practice(page);
    expect(turns).toMatchObject({ staves: 2, fits: true, awaitingMidi: [60] });
    expect(turns.braces).toBe(turns.systems); // six bars, one line at a time: a brace on every line
    expect(turns.linesPerPage).toBe(1);
    await playStepsWithVirtualPiano(page, TAKE_TURNS);
    await toScoreScreen(page);
    expect(await results(page)).toMatchObject({ accuracy: 1, mistakes: 0, notes: 20 });
    expect(await page.evaluate(() => window.__game.scene.getScene('results').result.bothHands)).toEqual({ notes: 0, together: 0 });
    expect((await sceneTexts(page, 'results')).some((t) => t.includes('Both hands together'))).toBe(false);
    expectNoErrors(errors);
  });

  test('ft_1_13.AC3: the two-hand pieces are open at level 1: levels lock no piece', async ({ page }) => {
    const errors = await openGame(page);
    for (const title of ['Take Turns', 'Both Hands']) {
      const index = await showMenuPageWith(page, title);
      expect(await page.evaluate((i) => window.__game.scene.getScene('menu').buttons[i].disabled, index), `${title} is open`).toBe(false);
    }
    expectNoErrors(errors);
  });
});

test.describe('one hand in practice (ft_0_15 rule 6)', () => {
  /** The piece's tracks of the right and the left hand. */
  const RH = 'rh', LH = 'lh';
  const hand = (steps: number[][], right: boolean) => steps.map((s) => s.filter((m) => (right ? m >= 60 : m < 60))).filter((s) => s.length > 0);
  /** The pass of this visit, and whether the staff's resting (grey, never awaited) staves are the left hand's or the right's. */
  const oneHandState = (page: import('@playwright/test').Page) =>
    page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice');
      const staves = scene.playSession.staffView.layout.systems[0].staves as { trackId: string; resting?: true }[];
      return { lap: (scene.startData.lap ?? 0) as number, resting: staves.filter((s) => s.resting).map((s) => s.trackId) };
    });

  test('ft_0_15.AC8 the right hand alone: the left rests grey, only the right is awaited, and a pass loops with no score or XP', async ({ page }) => {
    const errors = await openGame(page, OPEN);
    await openPiece(page, 'Both Hands');
    await pickChoice(page, 'practice', 'Wait', 'Right hand alone');
    await expect.poll(async () => (await practice(page)).awaitingMidi).toEqual([60]);
    expect(await oneHandState(page)).toEqual({ lap: 0, resting: [LH] });
    const xp = await totalXp(page);
    await playStepsWithVirtualPiano(page, hand(BOTH_HANDS, true));
    // the pass wraps over to bar 1 as a section's lap does: still one hand, no score screen, nothing earned
    await expect.poll(async () => (await oneHandState(page)).lap).toBe(1);
    expect(await oneHandState(page)).toEqual({ lap: 1, resting: [LH] });
    expect(await totalXp(page)).toBe(xp);
    await page.screenshot({ path: 'test-results/one-hand-right.png' });
    expectNoErrors(errors);
  });

  test('ft_0_15.AC8 the left hand alone awaits the left hand, and both hands again plays the piece as written', async ({ page }) => {
    const errors = await openGame(page, OPEN);
    await openPiece(page, 'Both Hands');
    await pickChoice(page, 'practice', 'Wait', 'Left hand alone');
    await expect.poll(async () => (await practice(page)).awaitingMidi).toEqual([48]);
    expect((await oneHandState(page)).resting).toEqual([RH]);
    await playStepsWithVirtualPiano(page, hand(BOTH_HANDS, false).slice(0, 2));
    await page.screenshot({ path: 'test-results/one-hand-left.png' });
    await pickChoice(page, 'practice', 'Wait', 'Both hands');
    await expect.poll(async () => (await practice(page)).awaitingMidi).toEqual([48, 60]);
    expect((await oneHandState(page)).resting).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_0_15.AC8 a two-hand piece keeps More in the strip, and its mode menu has the hand row', async ({ page }) => {
    const errors = await openGame(page, OPEN);
    await openPiece(page, 'Both Hands');
    await waitForScene(page, 'practice');
    expect(await sceneButton(page, 'practice', 'More')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'practice', await sceneButton(page, 'practice', 'Wait'));
    await expect.poll(() => sceneButton(page, 'practice', 'Left hand alone')).toBeGreaterThanOrEqual(0);
    await page.screenshot({ path: 'test-results/one-hand-menu.png' });
    expectNoErrors(errors);
  });

  test('ft_0_15.AC8 a piece for one hand has no hand row in its mode menu', async ({ page }) => {
    const errors = await openGame(page, OPEN);
    await openPiece(page, 'Little Steps');
    await waitForScene(page, 'practice');
    await clickButton(page, 'practice', await sceneButton(page, 'practice', 'Wait'));
    await expect.poll(() => sceneButton(page, 'practice', 'Tempo')).toBeGreaterThanOrEqual(0);
    expect(await sceneButton(page, 'practice', 'Both hands')).toBe(-1);
    expectNoErrors(errors);
  });
});

// the 1920x1080 full screen at Windows 125% scaling (d105)
test.describe('grand staff on the laptop full screen', () => {
  test('fits without overlap and the notes are large enough to read', async ({ page }) => {
    const errors = await openGame(page, OPEN);
    await useOneLine(page);
    await openPiece(page, 'Both Hands');
    const state = await practice(page);
    expect(state.fits).toBe(true);
    // One line at a time; in canvas pixels, which under display scaling are screen pixels: the notes stay as big as at 100%
    expect(state.staffSpace).toBeGreaterThanOrEqual(20 * TARGET_VIEW.deviceScaleFactor);
    expectNoErrors(errors);
  });
});
