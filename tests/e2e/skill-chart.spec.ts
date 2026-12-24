import type { Page } from '@playwright/test';
import { clickButton, expectNoErrors, openGame, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';
import { expect, test } from './fixtures';

/** The skill chart on the teacher's Skills page (ft_1_47): a line an axis, now and best, marked while they are estimates. */

test.describe('the skill chart (ft_1_47)', () => {
  test('ft_1_47.AC1 the teacher\'s Skills page writes a line an axis with the current and best values, and says they are estimated', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await page.evaluate(() => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { profile: { trainerXp: number } } };
      profiles.profile.trainerXp = 1500;
    });
    await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Skills'));
    await waitForScene(page, 'teacherSkills');
    await expect.poll(() => sceneTexts(page, 'teacherSkills')).toEqual(expect.arrayContaining(['Reading', 'First sight', 'Rhythm', 'Technique', 'Ear', 'Theory', 'Pieces', '~50 / 50']));
    expect((await sceneTexts(page, 'teacherSkills')).filter((t) => t === '-')).toHaveLength(6 + 6);
    expect((await sceneTexts(page, 'teacherSkills')).some((t) => t.startsWith('~ Estimated'))).toBe(true);
    expectNoErrors(errors);
  });

  // a picture of the teacher's page with a played-in player, made only on request (SKILL_PREVIEW is the file to write, without its extension)
  const played = (page: Page) => page.evaluate(() => {
    const { profiles } = window.__game.registry.get('context') as { profiles: { profile: { trainerXp: number; earPoints: number; attempts: unknown[] } } };
    const profile = profiles.profile;
    profile.trainerXp = 2400;
    profile.earPoints = 900;
    const attempt = (n: number, right: number, timing: number | null, together: number) => ({
      n, at: '1999-01-01T00:00:00Z', pieceId: 'p' + (n % 3), contentVersion: 1, stars: 2, play: { mode: 'wait', tempoPercent: 100 }, noteTimings: [], helps: [],
      result: { chartId: 'p', contentVersion: 1, notes: 20, firstTryCorrect: right, mistakes: 0, accuracy: 1, rhythmErrorMs: null, hints: { noteNames: 0, fingers: 0 }, bothHands: { notes: 10, together }, ...(timing === null ? {} : { timing: { played: 20, onTime: 10, early: 5, late: 5, missed: 0, meanAbsErrorMs: 40, score: timing } }) },
      xp: { kind: 'first', completion: 0, accuracy: 0, bonus: 0, replayFactor: 1, hintFactor: 1, bothHandsMultiplier: 1, total: 0 },
    });
    profile.attempts = [attempt(1, 18, 82, 8), attempt(2, 19, 74, 9), attempt(3, 20, 68, 9), attempt(4, 14, 60, 5), attempt(5, 15, 64, 6)];
  });
  const lang = () => (process.env.SKILL_LANG === 'et' ? null : 'en');

  test('preview: the teacher\'s page of a player with plays', async ({ page }) => {
    test.skip(!process.env.SKILL_PREVIEW, 'made on request');
    await openGame(page, '?device=virtual', lang(), 'profiles');
    await played(page);
    await clickButton(page, 'profiles', await profileButton(page, lang() === null ? 'Õpetaja' : 'Teacher'));
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', lang() === null ? 'Oskused' : 'Skills'));
    await waitForScene(page, 'teacherSkills');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${process.env.SKILL_PREVIEW}-teacher.png` });
  });
});
