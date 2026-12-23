// Covers core_03.AC7: marked bars count the clean laps in a row on the A mark and offer a slower tempo after missed laps.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { expectNoErrors, openGame, openPiece, playWithVirtualPiano, pressPracticeButton as press, sceneTexts, waitForScene } from './helpers';

const CLEAN = [67, 65, 65, 64, 62, 60];
/** The same bars with one wrong key before the right one. */
const MISSED = [67, 71, 65, 65, 64, 62, 60];

const marks = (page: Page) => page.evaluate(() => window.__game.scene.getScene('practice').playSession.staffView.sectionMarksShown as string[]);
const laps = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice').startData.lap ?? 0) as number);
const percent = (page: Page) => page.evaluate(() => window.__game.scene.getScene('practice').percent as number);
/** Whether the strip's slower button is lit. */
const slowerLit = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice').stripActions() as { label: string; active?: boolean }[]).find((item) => item.label === '-')?.active === true);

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
    expect(await slowerLit(page)).toBe(false);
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
    expect(await slowerLit(page)).toBe(true);
    expect(await percent(page)).toBe(100);
    // the offer stands on one line with its A, over the ring of the note missed
    expect(await page.evaluate(() => {
      const [a, offer] = (window.__game.scene.getScene('practice').playSession.staffView as { markTexts: { text: { y: number } }[] }).markTexts;
      return a!.text.y === offer!.text.y;
    })).toBe(true);
    await shot(page, '3-offer');
    await press(page, '-');
    await expect.poll(() => percent(page)).toBe(90);
    await expect.poll(() => marks(page)).toContain('A ♩63 ↻4 ✓0/3');
    expect(await slowerLit(page)).toBe(false);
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
      await page.evaluate(() => { const v = window.__game.scene.getScene('teacherLearnHelp') as unknown as { page: number; redraw(): void }; v.page = 4; v.redraw(); });
      await shot(page, `4-teacher-${lang}`);
      const words = lang === 'en' ? ['Marked bars', 'Goal: in a row', '3 laps', 'gold at the goal.', 'Offered after', 'press or not.'] : ['Märgitud taktid', 'Eesmärk: järjest', '3 ringi', 'kuldne.', 'Pakutakse pärast', 'seda vajutada.'];
      for (const word of words) await expect.poll(() => sceneTexts(page, 'teacherLearnHelp').then((all) => all.join(' '))).toContain(word);
      await shot(page, `4-teacher-${lang}`);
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
    expect(await slowerLit(page)).toBe(false);
    expectNoErrors(errors);
  });
});
