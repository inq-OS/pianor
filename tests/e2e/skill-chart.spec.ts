import type { Page } from '@playwright/test';
import { clickButton, expectNoErrors, openGame, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';
import { expect, test } from './fixtures';

/**
 * The skill chart on the player's card (ft_1_47 rule 6): a picture beside the stats with a number by each axis's symbol,
 * "-" where there is no evidence yet, and a "~" saying the values are estimates (d312: no words in it).
 */

async function openCard(page: Parameters<typeof openGame>[0], language: 'en' | 'et' = 'en') {
  const errors = await openGame(page, '?device=virtual', language === 'en' ? 'en' : null, 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  return errors;
}

test.describe('the skill chart (ft_1_47)', () => {
  test('ft_1_47.AC1 a new player\'s card shows the chart with a dash by each of the six axes', async ({ page }) => {
    const errors = await openCard(page);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your card'));
    await expect.poll(() => sceneTexts(page, 'profile')).toContain('Rank 1');
    const texts = await sceneTexts(page, 'profile');
    expect(texts.filter((t) => t === '-')).toHaveLength(6);
    expect(texts).toContain('~');
    expectNoErrors(errors);
  });

  test('ft_1_47.AC2 the numbers are the best values: a player with plays and trainer points shows them', async ({ page }) => {
    const errors = await openCard(page);
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('profile') as unknown as { registry: { get(k: string): { profiles: { active: Record<string, unknown> } } } };
      const profile = scene.registry.get('context').profiles.active as { trainerXp: number; earPoints: number };
      profile.trainerXp = 1500;
      profile.earPoints = 500;
    });
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your card'));
    await expect.poll(() => sceneTexts(page, 'profile')).toContain('Rank 1');
    const texts = await sceneTexts(page, 'profile');
    // theory 1500 / (1500 + 1500) is 50, the ear 500 / (500 + 1500) is 25; the four others have no evidence yet
    expect(texts).toContain('50');
    expect(texts).toContain('25');
    expect(texts.filter((t) => t === '-')).toHaveLength(4);
    expectNoErrors(errors);
  });

  test('ft_1_47.AC3 a press on an axis of the card opens what feeds it: the ear opens the ear trainer', async ({ page }) => {
    const errors = await openCard(page);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your card'));
    await expect.poll(() => sceneTexts(page, 'profile')).toContain('Rank 1');
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Ear'));
    await waitForScene(page, 'earTrainer');
    expectNoErrors(errors);
  });

  test('ft_1_47.AC1 an axis the knowledge document measures is read from it, with no "~" once every axis is', async ({ page }) => {
    const errors = await openCard(page);
    // a mastered note-reading run and a heard one in the knowledge document, as the trainers would keep them
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { addEvidence(r: unknown[]): Promise<boolean> } };
      await profiles.addEvidence([
        { at: '1999-01-01T00:00:00.000Z', topics: ['B1'], source: 'trainer', ref: 'notes-1', items: 200, firstTry: 200 },
        { at: '1999-01-01T00:01:00.000Z', topics: ['O1'], source: 'trainer', ref: 'ear-1', items: 100, firstTry: 100 },
      ]);
    });
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your card'));
    // reading: 200 of 200 first tries, its full count; ear: 100 first tries of its full 200, half of it
    await expect.poll(() => sceneTexts(page, 'profile')).toEqual(expect.arrayContaining(['100', '50']));
    expectNoErrors(errors);
  });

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
    await expect.poll(() => sceneTexts(page, 'teacherSkills')).toEqual(expect.arrayContaining(['Reading', 'Rhythm', 'Technique', 'Ear', 'Theory', 'Repertoire', '~50 / 50']));
    expect((await sceneTexts(page, 'teacherSkills')).filter((t) => t === '-')).toHaveLength(5 + 5);
    expect((await sceneTexts(page, 'teacherSkills')).some((t) => t.startsWith('~ Estimated'))).toBe(true);
    expectNoErrors(errors);
  });

  // pictures of the card and of the teacher's page with a played-in player, made only on request (SKILL_PREVIEW is the file to write, without its extension)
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

  test('preview: the card of a player with plays', async ({ page }) => {
    test.skip(!process.env.SKILL_PREVIEW, 'made on request');
    await openCard(page, lang() === null ? 'et' : 'en');
    await played(page);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', lang() === null ? 'Sinu kaart' : 'Your card'));
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${process.env.SKILL_PREVIEW}.png` });
  });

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

test.describe('the player level and the concept rows on the card (ft_0_10.AC13, d361)', () => {
  test('ft_0_10.AC13 the card shows the player level as the sum of the concept levels, and the XP rank beside it', async ({ page }) => {
    const errors = await openCard(page);
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('profile') as unknown as { registry: { get(k: string): { profiles: { active: Record<string, unknown> } } } };
      scene.registry.get('context').profiles.active.ladderLevels = { reading: 3, values: 1, ear: 2 }; // the one reading level of a save from before the branches
    });
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your card'));
    await expect.poll(() => sceneTexts(page, 'profile')).toContain('Level 6');
    expect(await sceneTexts(page, 'profile')).toEqual(expect.arrayContaining(['Rank 1', '3', '1', '0', '2', 'C4', 'C3', 'G4', 'C5', 'G2', 'C2', 'C6', 'C4±']));
    await page.screenshot({ path: 'test-results/concept-rows-card.png' });
    expectNoErrors(errors);
  });
});
