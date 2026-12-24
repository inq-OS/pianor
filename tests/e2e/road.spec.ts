import type { Page } from '@playwright/test';
import { clickButton, clickToolbar, expectNoErrors, openGame, sceneButton, waitForScene } from './helpers';
import { expect, test } from './fixtures';

/**
 * The student's road (ft_1_45): the room's map, the road full screen, and the suggested node one press from
 * the room. The teacher's pieces are the default plan, so a curriculum with two pieces gives a road of two nodes.
 */

async function toRoom(page: Page, query = '?device=virtual') {
  const errors = await openGame(page, query, 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  return errors;
}

/** Gives the active player two curriculum pieces and opens the room again, so it reads the road. */
async function withPieces(page: Page) {
  await page.evaluate(async () => {
    const context = window.__game.registry.get('context') as { profiles: { profile: { id: string }; curriculumOf(id: string): Promise<{ pieces: unknown[] } | null>; saveCurriculum(id: string, c: unknown): Promise<boolean> } };
    const id = context.profiles.profile.id;
    const curriculum = (await context.profiles.curriculumOf(id)) ?? { pieces: [] };
    await context.profiles.saveCurriculum(id, { ...curriculum, pieces: [
      { piece: 'au-clair-de-la-lune', deadline: '2999-01-02', priority: 5 },
      { piece: 'breeze-run', deadline: '2999-01-01', priority: 5 },
    ] });
    (window.__game.scene.getScene('profile') as unknown as { scene: { restart(): void } }).scene.restart();
  });
  await waitForScene(page, 'profile');
}

const roadButton = async (page: Page) => (await sceneButton(page, 'profile', 'Your road')) >= 0;

test.describe('the student\'s road (ft_1_45)', () => {
  test('ft_1_45.AC4 a player with no plan has no road on the map and no wall chart, and the stand\'s lesson book is as before', async ({ page }) => {
    const errors = await toRoom(page);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { root: { getByName(n: string): unknown } }).root.getByName('roadChart') === null)).toBe(true);
    expect(await roadButton(page)).toBe(false);
    expect(await sceneButton(page, 'profile', 'Next on your road')).toBe(-1);
    expectNoErrors(errors);
  });

  test('ft_1_45.AC1 ft_1_45.AC4 the room\'s map pulls the whole road out, every node drawn with its kind and state', async ({ page }) => {
    const errors = await toRoom(page);
    await withPieces(page);
    await expect.poll(() => roadButton(page)).toBe(true);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your road'));
    await waitForScene(page, 'road');
    const shown = () => page.evaluate(() => (window.__game.scene.getScene('road') as unknown as { shown: { nodes: { id: string; kind: string; state: string }[] } | null }).shown);
    await expect.poll(async () => (await shown())?.nodes.length).toBe(2);
    // the earlier deadline first, and suggested
    expect((await shown())!.nodes).toEqual([
      expect.objectContaining({ id: 'breeze-run', kind: 'piece', state: 'suggested' }),
      expect.objectContaining({ id: 'au-clair-de-la-lune', kind: 'piece', state: 'ready' }),
    ]);
    // ft_1_45.AC1: every node opens with one press: a piece opens its stages on the piece map, taken in hand, and Back returns to the road
    const second = await sceneButton(page, 'road', 'Au Clair de la Lune');
    await clickButton(page, 'road', second);
    await waitForScene(page, 'pieceMap');
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.chosenInHand as string | undefined)).toBe('au-clair-de-la-lune');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'road');
    expectNoErrors(errors);
  });

  test('ft_1_45.AC2 the suggested node is one press from the room: the tucked map\'s mark opens it', async ({ page }) => {
    const errors = await toRoom(page, '?device=virtual&learn=1');
    await withPieces(page);
    await expect.poll(() => roadButton(page)).toBe(true);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Next on your road'));
    await waitForScene(page, 'practice');
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { fullChart: { id: string } }).fullChart.id)).toBe('breeze-run');
    // the piece opens where its stages stand, to be learned and in hand, not as a plain play; Back returns to the room
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: { learn?: boolean } }).startData.learn)).toBe(true);
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').profiles.chosenInHand as string | undefined)).toBe('breeze-run');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });

  test('ft_1_45.AC2 a piece with its first gate won opens at the next one', async ({ page }) => {
    const errors = await toRoom(page, '?device=virtual&learn=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      await profiles.saveLearnProgress('breeze-run', { step: 40, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: Array.from({ length: 40 }, () => 'gold'), lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z', bpm: [60], stepBars: 1 });
    });
    await withPieces(page);
    await expect.poll(() => roadButton(page)).toBe(true);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Next on your road'));
    await waitForScene(page, 'practice');
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: { chartId: string; layer?: string } }).startData)).toMatchObject({ chartId: 'breeze-run', layer: 'pulse' });
    expectNoErrors(errors);
  });

  test('core_16.AC8 a milestone done puts its prize in the backpack, whose tooltip names what was played to earn it', async ({ page }) => {
    const errors = await toRoom(page);
    // the teacher's own plan: a milestone that needs one lesson, and the player has the lesson's medal
    await page.evaluate(async () => {
      const context = window.__game.registry.get('context') as { profiles: { profile: { id: string }; curriculumOf(id: string): Promise<{ pieces: unknown[] } | null>; saveCurriculum(id: string, c: unknown): Promise<boolean>; keepLessonMedal(lesson: string, medal: string): Promise<string> } };
      const id = context.profiles.profile.id;
      const curriculum = (await context.profiles.curriculumOf(id)) ?? { pieces: [] };
      await context.profiles.saveCurriculum(id, { ...curriculum, plans: [{ plan: 'own-steps', own: { schemaVersion: 1, id: 'own-steps', nodes: [
        { id: 'half-step', kind: 'lesson', ref: 'half-step' },
        { id: 'done', kind: 'milestone', prize: 'road-compass' },
      ], links: [{ from: 'half-step', to: 'done', kind: 'needs' }] } }] });
      await context.profiles.keepLessonMedal('half-step', 'gold');
      (window.__game.scene.getScene('profile') as unknown as { scene: { restart(): void } }).scene.restart();
    });
    await waitForScene(page, 'profile');
    const bag = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { backpackItems(): { label: string; tooltip?: string }[] }).backpackItems().map((i) => i.tooltip ?? i.label));
    await expect.poll(bag, { timeout: 15_000 }).toContain('Compass: for Half steps');
    expectNoErrors(errors);
  });

  test('ft_1_45.AC1 a review node opens Kiur\'s asking with the due cards of its topics, and leaving goes back to the road', async ({ page }) => {
    const errors = await toRoom(page);
    await page.evaluate(async () => {
      const context = window.__game.registry.get('context') as { profiles: { profile: { id: string }; curriculumOf(id: string): Promise<{ pieces: unknown[] } | null>; saveCurriculum(id: string, c: unknown): Promise<boolean>; keepLessonMedal(lesson: string, medal: string, cards: unknown[]): Promise<string> } };
      const id = context.profiles.profile.id;
      const curriculum = (await context.profiles.curriculumOf(id)) ?? { pieces: [] };
      await context.profiles.saveCurriculum(id, { ...curriculum, plans: [{ plan: 'own-review', own: { schemaVersion: 1, id: 'own-review', nodes: [
        { id: 'half-step', kind: 'lesson', ref: 'half-step' },
        { id: 'look-back', kind: 'review' },
      ], links: [{ from: 'half-step', to: 'look-back', kind: 'needs' }] } }] });
      await context.profiles.keepLessonMedal('half-step', 'gold', [{
        id: 'half-step#check', topic: 'D1', ask: { kind: 'name', generator: 'step', args: { semitones: 1, direction: 'up' } },
        fsrs: { due: '1999-01-02T00:00:00.000Z', stability: 0, difficulty: 0, reps: 0, lapses: 0 },
      }]);
      window.__game.scene.stop('profile');
      window.__game.scene.start('road');
    });
    await waitForScene(page, 'road');
    await expect.poll(async () => (await sceneButton(page, 'road', 'Review')) >= 0).toBe(true);
    await clickButton(page, 'road', await sceneButton(page, 'road', 'Review'));
    await waitForScene(page, 'kiurAsks');
    expect(await page.evaluate(() => (window.__game.scene.getScene('kiurAsks') as unknown as { run: { total(): number } }).run.total())).toBe(1);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'road');
    expectNoErrors(errors);
  });

  test('core_16.AC9 a given first month shows its first week, and a trainer on the road opens its screen and is done once its rounds are played', async ({ page }) => {
    const errors = await toRoom(page);
    const give = (plans: unknown[]) => page.evaluate(async (list) => {
      const context = window.__game.registry.get('context') as { profiles: { profile: { id: string }; curriculumOf(id: string): Promise<{ pieces: unknown[] } | null>; saveCurriculum(id: string, c: unknown): Promise<boolean> } };
      const id = context.profiles.profile.id;
      const curriculum = (await context.profiles.curriculumOf(id)) ?? { pieces: [] };
      await context.profiles.saveCurriculum(id, { ...curriculum, plans: list });
      for (const key of ['profile', 'road']) window.__game.scene.stop(key);
      window.__game.scene.start('road');
    }, plans);
    const shown = () => page.evaluate(() => (window.__game.scene.getScene('road') as unknown as { shown: { nodes: { id: string; state: string }[] } | null }).shown?.nodes.map((n) => [n.id, n.state]) ?? []);
    await give([{ plan: 'first-month' }]);
    await waitForScene(page, 'road');
    await expect.poll(async () => (await shown()).find(([, state]) => state === 'suggested')?.[0]).toBe('fisherman-1');

    await give([{ plan: 'mix', own: { schemaVersion: 1, id: 'mix', nodes: [{ id: 'by-ear', kind: 'trainer', ref: 'ear', plays: 1 }, { id: 'new-music', kind: 'trainer', ref: 'sight', plays: 1 }, { id: 'keep-the-beat', kind: 'trainer', ref: 'rhythm', plays: 1 }], links: [] } }]);
    await expect.poll(shown).toEqual([['by-ear', 'suggested'], ['new-music', 'ready'], ['keep-the-beat', 'ready']]);
    await clickButton(page, 'road', await sceneButton(page, 'road', 'Ear training'));
    await waitForScene(page, 'earTrainer');
    await page.evaluate(async () => {
      const context = window.__game.registry.get('context') as { profiles: { addTrainerSession(r: unknown): Promise<unknown> } };
      await context.profiles.addTrainerSession({ trainer: 'ear', at: '1999-01-02T10:00:00.000Z', ms: 1000, items: 9, firstTry: 8, xp: 20, best: 6 });
      window.__game.scene.stop('earTrainer');
      window.__game.scene.start('road');
    });
    await waitForScene(page, 'road');
    await expect.poll(shown).toEqual([['by-ear', 'done'], ['new-music', 'suggested'], ['keep-the-beat', 'ready']]);
    await clickButton(page, 'road', await sceneButton(page, 'road', 'First sight'));
    await waitForScene(page, 'firstSight');
    await page.evaluate(async () => {
      const context = window.__game.registry.get('context') as { profiles: { saveRhythm(r: unknown): Promise<unknown> } };
      await context.profiles.saveRhythm({ rounds: 1, clean: {} });
      window.__game.scene.stop('firstSight');
      window.__game.scene.start('road');
    });
    await waitForScene(page, 'road');
    await expect.poll(shown).toEqual([['by-ear', 'done'], ['new-music', 'suggested'], ['keep-the-beat', 'done']]);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/road.png` });
    await clickButton(page, 'road', await sceneButton(page, 'road', 'Rhythm: hear it, tap it, play it'));
    await waitForScene(page, 'rhythm');
    expectNoErrors(errors);
  });
});
