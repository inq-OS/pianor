// Covers core_03.AC7: marked bars count the clean laps in a row on the A mark and offer a slower tempo after missed laps.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, expectNoErrors, openGame, openSettings, openPiece, playWithVirtualPiano, pressPracticeButton as press, sceneButton, sceneTexts, waitForScene, tempoButton } from './helpers';

const CLEAN = [67, 65, 65, 64, 62, 60];
/** The same bars with one wrong key before the right one. */
const MISSED = [67, 71, 65, 65, 64, 62, 60];

const marks = (page: Page) => page.evaluate(() => window.__game.scene.getScene('practice').playSession.staffView.sectionMarksShown as string[]);
const laps = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice').startData.lap ?? 0) as number);
const percent = (page: Page) => page.evaluate(() => window.__game.scene.getScene('practice').percent as number);
/** Whether the strip's tempo button is framed, a slower tempo offered. */
const slowerOffered = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice').stripActions() as { label: string; offered?: boolean }[]).find((item) => item.label.endsWith('%'))?.offered === true);

/** The pictures of the screens, kept only with PREVIEW_DIR set. */
async function shot(page: Page, name: string): Promise<void> {
  if (process.env.PREVIEW_DIR) await page.screenshot({ path: `${process.env.PREVIEW_DIR}/laps-${name}.png` });
}

/** Bars 2 to `last` marked from the keyboard. */
async function markBars(page: Page, last = 3): Promise<void> {
  await page.keyboard.press('Shift+KeyR');
  await page.keyboard.type('2');
  await page.keyboard.press('Enter');
  await page.keyboard.type(String(last));
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').chart.id as string)).toBe(`little-steps#bars-2-${last}`);
}

async function lap(page: Page, keys: number[]): Promise<void> {
  const before = await laps(page);
  await playWithVirtualPiano(page, keys);
  await expect.poll(() => laps(page)).toBe(before + 1);
}

test.describe('core_03.AC7 laps in a row of marked bars', () => {
  test('clean laps in a row are counted, gold at the goal; a miss, or starting over after one, begins again', async ({ page }) => {
    test.slow();
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await markBars(page);
    await expect.poll(() => marks(page)).toContain('A ♩70 ↻1 ✓0/3');
    await lap(page, CLEAN);
    await lap(page, CLEAN);
    await expect.poll(() => marks(page)).toContain('A ♩70 ↻3 ✓2/3');
    await shot(page, '1-two');
    await lap(page, CLEAN);
    await expect.poll(() => marks(page)).toContain('A ♩70 ↻4 ✓3');
    await shot(page, '2-goal');
    // starting over with nothing wrong keeps the count
    await playWithVirtualPiano(page, [67]);
    await page.keyboard.press('Space');
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').playSession.controller.getState().stepIndex as number)).toBe(0);
    await expect.poll(() => marks(page)).toContain('A ♩70 ↻4 ✓3');
    // starting over after a wrong key does not save it
    await playWithVirtualPiano(page, [67, 71]);
    await page.keyboard.press('Space');
    await expect.poll(() => marks(page)).toContain('A ♩70 ↻4 ✓0/3');
    // Wait mode with no click: the tempo is not heard, so none is offered
    await lap(page, MISSED);
    await lap(page, MISSED);
    await lap(page, MISSED);
    await expect.poll(() => marks(page)).toContain('A ♩70 ↻7 ✓0/3');
    expect(await slowerOffered(page)).toBe(false);
    expectNoErrors(errors);
  });

  test('a trip to the settings in the middle of a missed lap does not save the count', async ({ page }) => {
    test.slow();
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await markBars(page);
    await lap(page, CLEAN);
    await lap(page, CLEAN);
    const thereAndBack = async () => {
      await openSettings(page);
      await clickToolbar(page, 'back');
      await waitForScene(page, 'practice');
    };
    const step = () => page.evaluate(() => window.__game.scene.getScene('practice').playSession.controller.getState().stepIndex as number);
    // Wait mode picks the lap up where it stood, its wrong key too
    await playWithVirtualPiano(page, [67, 71]);
    await expect.poll(step).toBe(1);
    await thereAndBack();
    expect(await step()).toBe(1);
    await expect.poll(() => marks(page)).toContain('A ♩70 ↻3 ✓2/3');
    await page.keyboard.press('Space');
    await expect.poll(() => marks(page)).toContain('A ♩70 ↻3 ✓0/3');
    // a lap with nothing wrong keeps the count
    await lap(page, CLEAN);
    await playWithVirtualPiano(page, [67]);
    await expect.poll(step).toBe(1);
    await thereAndBack();
    await page.keyboard.press('Space');
    await expect.poll(step).toBe(0);
    await expect.poll(() => marks(page)).toContain('A ♩70 ↻4 ✓1/3');
    expectNoErrors(errors);
  });

  test('a page opened over a missed lap in Tempo mode starts it over as a missed one', async ({ page }) => {
    test.slow();
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await page.evaluate(() => { (window.__game.scene.getScene('practice') as unknown as { setMode(choice: string): void }).setMode('tempo'); });
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { transport: unknown }).transport !== null)).toBe(true);
    await markBars(page);
    const streak = () => page.evaluate(() => { const s = window.__game.scene.getScene('practice'); return { missed: (s.startData.lapStreak?.missed ?? 0) as number, wrong: s.lapWrong as boolean }; });
    // the first key starts the count-in; with no more keys the first note's time runs out
    await playWithVirtualPiano(page, [67]);
    await expect.poll(async () => (await streak()).wrong, { timeout: 20_000 }).toBe(true);
    // the teacher shows how it goes, and gives the keyboard back
    await press(page, 'Teacher plays');
    await press(page, 'Teacher plays');
    await expect.poll(streak).toEqual({ missed: 1, wrong: false });
    expectNoErrors(errors);
  });

  test('after three missed laps a slower tempo is offered, taken only by a press', async ({ page }) => {
    test.slow();
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await press(page, 'Click');
    await markBars(page, 2);
    const missed = [67, 71, 65, 65];
    for (let i = 0; i < 3; i++) await lap(page, missed.slice(0, 4));
    await expect.poll(() => marks(page)).toContain('A ♩70 ↻4 →♩63');
    expect(await slowerOffered(page)).toBe(true);
    expect(await percent(page)).toBe(100);
    // the offer stands on one line with its A, over the ring of the note missed
    expect(await page.evaluate(() => {
      const [a, offer] = (window.__game.scene.getScene('practice').playSession.staffView as { markTexts: { text: { y: number } }[] }).markTexts;
      return a!.text.y === offer!.text.y;
    })).toBe(true);
    await shot(page, '3-offer');
    // the button opens its bar, whose minus is framed and takes the offer
    await clickButton(page, 'practice', await tempoButton(page));
    await press(page, '-');
    await expect.poll(() => percent(page)).toBe(90);
    await expect.poll(() => marks(page)).toContain('A ♩63 ↻4 ✓0/3');
    expect(await slowerOffered(page)).toBe(false);
    expectNoErrors(errors);
  });

  for (const lang of ['en', 'et'] as const) {
    test(`the teacher switches both off and sets their numbers for one player, in ${lang}`, async ({ page }) => {
      test.slow();
      const errors = await openGame(page, '?device=virtual', lang);
      await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('teacherGate'); });
      await waitForScene(page, 'teacherGate');
      await page.keyboard.type('pianor');
      await page.keyboard.press('Enter');
      await waitForScene(page, 'teacher');
      await page.evaluate(() => { const player = window.__game.registry.get('context').profiles.profile.id; window.__game.scene.stop('teacher'); window.__game.scene.start('teacherLearnHelp', { player }); });
      await waitForScene(page, 'teacherLearnHelp');
      await page.waitForFunction(() => (window.__game.scene.getScene('teacherLearnHelp') as unknown as { learnHelp: unknown }).learnHelp !== null);
      const words = lang === 'en' ? ['Marked bars', 'Goal: in a row', '3 laps', 'starts again.', 'After missed laps', 'not changed.'] : ['Märgitud taktid', 'Eesmärk: järjest', '3 ringi', 'kuldne.', 'Vigaseid ringe', 'vaid vajutusest.'];
      while (!(await sceneTexts(page, 'teacherLearnHelp')).join(' ').includes(words[0]!)) await clickButton(page, 'teacherLearnHelp', await sceneButton(page, 'teacherLearnHelp', lang === 'en' ? 'Next' : 'Järgmine'));
      await shot(page, `4-teacher-${lang}`);
      for (const word of words) await expect.poll(() => sceneTexts(page, 'teacherLearnHelp').then((all) => all.join(' '))).toContain(word);
      // the goal one up and the slower offer off, saved for this player only
      const tap = async (label: string, nth = 0) => {
        const all = await page.evaluate((text) => (window.__game.scene.getScene('teacherLearnHelp').buttons as { options: { label: string } }[]).flatMap((b, i) => (b.options.label === text ? [i] : [])), label);
        await clickButton(page, 'teacherLearnHelp', all[nth]!);
      };
      await tap('+');
      await tap(lang === 'en' ? 'No' : 'Ei', 1);
      expect((await sceneTexts(page, 'teacherLearnHelp')).join(' ')).toContain(lang === 'en' ? '(default 3)' : '3)');
      await shot(page, `4-teacher-${lang}`);
      await tap(lang === 'en' ? 'Save' : 'Salvesta');
      await expect.poll(() => page.evaluate(() => {
        const { profiles } = window.__game.registry.get('context');
        return profiles.learnSettingsOf(profiles.profile.id).then((s: { laps?: unknown } | null) => s?.laps);
      })).toEqual({ inRow: 4, slower: false });
      await page.evaluate(() => { window.__game.scene.stop('teacherLearnHelp'); window.__game.scene.start('practice', { chartId: 'little-steps' }); });
      await waitForScene(page, 'practice');
      await markBars(page);
      await expect.poll(() => marks(page)).toContain('A ♩70 ↻1 ✓0/4');
      expectNoErrors(errors);
    });
  }

  test('with both switched off by the teacher the A mark carries the tempo and the lap alone', async ({ page }) => {
    const errors = await openGame(page);
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      await profiles.setLearnSettingsOf(profiles.profile.id, { ...profiles.learnSettings, laps: { count: false, slower: false } });
    });
    await openPiece(page, 'Little Steps');
    await press(page, 'Click');
    await markBars(page);
    await expect.poll(() => marks(page)).toContain('A ♩70 ↻1');
    for (let i = 0; i < 3; i++) await lap(page, MISSED);
    await expect.poll(() => marks(page)).toContain('A ♩70 ↻4');
    expect(await slowerOffered(page)).toBe(false);
    expectNoErrors(errors);
  });
});
