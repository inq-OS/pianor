// Covers ft_1_61.AC1, ft_1_61.AC2, ft_1_61.AC5, ft_1_61.AC6 and ft_Y_06.AC15: the teacher marks a player young from her screen, and the awaited key
// then lights after the wait alone, in a piece the player picks and in a learning run.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, clickButton, clickToolbar, expectNoErrors, goToMainMenu, openGame, openPiece, playWithVirtualPiano, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';

/** The keys lit on the on-screen piano now, by MIDI number. */
const litKeys = (page: Page) => page.evaluate(() => [...document.querySelectorAll('[data-lit="true"]')].map((el) => Number(el.getAttribute('data-midi'))));
const curriculum = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.curriculumOf(profiles.profile.id)) as { young?: { lightAfterS: number } } | null;
});

/** The teacher's screen for the active player, behind her password (pianor by default). */
async function openTeacher(page: Page): Promise<void> {
  await goToMainMenu(page);
  await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
}

/** Mark the active player young with a wait of `seconds`, as the teacher's page saves it. */
async function makeYoung(page: Page, seconds: number): Promise<void> {
  await page.evaluate(async (s) => {
    const { profiles } = window.__game.registry.get('context');
    const now = await profiles.curriculumOf(profiles.profile.id);
    await profiles.saveCurriculum(profiles.profile.id, { ...(now ?? { base: 85, pieces: [], calendar: [] }), young: { lightAfterS: s } });
    await profiles.updateKeyLights({ enabled: true });
  }, seconds);
  await page.evaluate(() => window.__game.registry.get('context').keyboardSwitch.toggle());
}

test.describe('young player (ft_1_61)', () => {
  test('ft_1_61.AC1 the teacher marks the player young and sets the wait: every press shows, Save keeps it and switches the light on', async ({ page }) => {
    const errors = await openGame(page);
    await openTeacher(page);
    await expect.poll(() => sceneButton(page, 'teacher', 'Young player')).toBeGreaterThan(-1);
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Young player'));
    await waitForScene(page, 'teacherYoung');
    await expect.poll(() => sceneTexts(page, 'teacherYoung')).toEqual(expect.arrayContaining(['Young player', 'Key light after', '-', 'For a child who plays before reading notes.']));
    const press = async (label: string) => clickButton(page, 'teacherYoung', await sceneButton(page, 'teacherYoung', label));
    await press('Yes');
    // ft_1_61.AC6 each help is a switch: the ring off
    await expect.poll(() => sceneTexts(page, 'teacherYoung')).toEqual(expect.arrayContaining(['Wait grows', 'Ring while waiting', 'Lamps and keepsake']));
    const noButtons = await page.evaluate(() => (window.__game.scene.getScene('teacherYoung').buttons as { options: { label: string } }[])
      .flatMap((b, i) => (b.options.label === 'No' ? [i] : [])));
    // the young line's No, then the wait growing's, then the ring's
    await clickButton(page, 'teacherYoung', noButtons[2]!);
    await press('+');
    await expect.poll(() => sceneTexts(page, 'teacherYoung')).toEqual(expect.arrayContaining(['8 s', 'Not saved yet']));
    expect((await curriculum(page))?.young).toBeUndefined();
    await page.screenshot({ path: 'test-results/teacher-young.png' });
    await press('Save');
    await expect.poll(async () => (await curriculum(page))?.young).toEqual({ lightAfterS: 8, ring: false });
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.keyLights.enabled)).toBe(true);
    // Back with something not saved says so first
    await press('No');
    await clickToolbar(page, 'back');
    await expect.poll(() => sceneTexts(page, 'teacherYoung')).toContain('Not saved. Back again leaves without saving.');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'teacher');
    expect((await curriculum(page))?.young).toEqual({ lightAfterS: 8, ring: false });
    expectNoErrors(errors);
  });

  test('ft_Y_06.AC15 a young player\'s key lights after the wait, and wrong keys never bring it sooner', async ({ page }) => {
    test.slow();
    const errors = await openGame(page);
    await makeYoung(page, 8);
    await openPiece(page, 'Little Steps');
    await page.waitForTimeout(800);
    expect(await litKeys(page)).toEqual([]);
    // ft_1_61.AC6 the ring by the awaited note fills while the light waits
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice').playSession.staffView as unknown as { ringShown: string }).ringShown)).toMatch(/^0:\d+$/);
    // three wrong keys: today's rule would light it after two
    for (let i = 0; i < 3; i++) await playWithVirtualPiano(page, [LITTLE_STEPS[0]! + 1]);
    expect(await litKeys(page)).toEqual([]);
    await expect.poll(() => litKeys(page), { timeout: 12_000 }).toEqual([LITTLE_STEPS[0]]);
    // the right key: the next note waits again from the start
    await playWithVirtualPiano(page, [LITTLE_STEPS[0]!]);
    await expect.poll(() => litKeys(page)).toEqual([]);
    await expect.poll(() => litKeys(page), { timeout: 12_000 }).toEqual([LITTLE_STEPS[1]]);
    expectNoErrors(errors);
  });

  test('ft_1_61.AC2 a young player\'s learning run offers the light with no policy of the teacher', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?learn=1');
    await makeYoung(page, 3);
    await page.evaluate(() => (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start('practice', { chartId: 'little-steps', learn: true }));
    await waitForScene(page, 'practice');
    // no wrong key and no policy: only the young wait can light it
    await expect.poll(() => litKeys(page), { timeout: 8000 }).toEqual([LITTLE_STEPS[0]]);
    expectNoErrors(errors);
  });

  test('ft_1_61.AC5 a young player\'s score screen shows the time to the key, the notes that needed the light and the wait', async ({ page }) => {
    const errors = await openGame(page);
    await makeYoung(page, 8);
    await openPiece(page, 'Little Steps');
    // one wrong key first on the second note: it needed the light; the rest beat it
    await playWithVirtualPiano(page, [LITTLE_STEPS[0]!, LITTLE_STEPS[1]! - 1, ...LITTLE_STEPS.slice(1)]);
    await expect.poll(() => page.evaluate(() => (window.__game.registry.get('context').profiles.profile as { lightWait?: { recent: string } }).lightWait?.recent ?? '')).toBe('10111111111');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'results');
    const texts = await sceneTexts(page, 'results');
    expect(texts).toEqual(expect.arrayContaining(['Needed the light: 1 of 11', 'Light waits: 8 s → 8 s']));
    expect(texts.some((line) => /^Time to the key: \d+\.\d s$/.test(line))).toBe(true);
    // ft_1_61.AC6 the lamps from 8 s to off, the first lit
    expect(await page.evaluate(() => window.__game.scene.getScene('results').lampsShown as number)).toBe(1);
    await page.screenshot({ path: 'test-results/young-results.png' });
    expectNoErrors(errors);
  });
});
