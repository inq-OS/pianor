// Covers core_16.AC5, core_14.AC7 (a test on the road, answered on the keys, kept as a test record).
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { becomePowerUser, clickButton, expectNoErrors, openGame, sceneButton, sceneTexts, waitForScene } from './helpers';

/**
 * A test on the student's road (core_16 slice 3): from the room's wall chart to the road, a press on the test opens it, its
 * items are answered on the keys, and once passed the road counts it done and suggests the node after it. A failed one
 * keeps nothing from the student and can be taken again.
 */

type Now = { index: number; topic: string; item: { shown: number[]; answer: number[] }; played: number } | null;
const current = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('test') as unknown as { run: { current(): Now } }).run.current());
const shown = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('test') as unknown as { shown: { dots: string[]; result: { items: number; firstTry: number } | null; passed: boolean; need: string | null } }).shown);
const press = (page: Page, midi: number) => page.evaluate((m) => {
  window.__virtualDevice!.press(m, 80);
  window.__virtualDevice!.release(m);
}, midi);
const shot = async (page: Page, name: string) => {
  if (process.env.TEST_SHOTS) await page.screenshot({ path: `${process.env.TEST_SHOTS}/${name}.png` });
};
const roadNodes = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('road') as unknown as { shown: { nodes: { id: string; state: string }[] } | null }).shown?.nodes ?? []);

/** The room of the first player, given a plan of their own: the steps test, then the whole-step lesson; or the lesson behind a tested link. */
async function roomWithPlan(page: Page, onLink: boolean) {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  await page.evaluate(async (link) => {
    const { profiles } = window.__game.registry.get('context') as { profiles: { profile: { id: string }; saveCurriculum(id: string, c: unknown): Promise<boolean> } };
    const own = link
      ? { schemaVersion: 1, id: 'mine', nodes: [{ id: 'half', kind: 'lesson', ref: 'half-step' }, { id: 'whole', kind: 'lesson', ref: 'whole-step' }], links: [{ from: 'half', to: 'whole', kind: 'needs', test: 'steps-test' }] }
      : { schemaVersion: 1, id: 'mine', nodes: [{ id: 'check', kind: 'test', ref: 'steps-test' }, { id: 'whole', kind: 'lesson', ref: 'whole-step' }], links: [{ from: 'check', to: 'whole', kind: 'needs' }] };
    await profiles.saveCurriculum(profiles.profile.id, { base: 85, calendar: [], pieces: [], plans: [{ plan: 'mine', own }] });
    (window.__game.scene.getScene('profile') as unknown as { scene: { restart(): void } }).scene.restart();
  }, onLink);
  await waitForScene(page, 'profile');
  await expect.poll(async () => (await sceneButton(page, 'profile', 'Your road')) >= 0).toBe(true);
  return errors;
}

/** Answers every item, the item at `missAt` first with a wrong key. */
async function answerAll(page: Page, missAt = -1) {
  for (let guard = 0; guard < 40; guard++) {
    const now = await current(page);
    if (now === null) return;
    if (now.index === missAt && now.played === 0) await press(page, now.item.answer[0]! + 5);
    await press(page, now.item.answer[now.played]!);
    await expect.poll(async () => JSON.stringify(await current(page))).not.toBe(JSON.stringify(now));
  }
}

test.describe('a test on the road (core_16)', () => {
  test('core_16.AC5 core_14.AC7 the road\'s test opens on a press, is answered on the keys, and once passed the next node is suggested', async ({ page }) => {
    const errors = await roomWithPlan(page, false);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your road'));
    await waitForScene(page, 'road');
    await expect.poll(() => roadNodes(page)).toEqual([expect.objectContaining({ id: 'check', state: 'suggested' }), expect.objectContaining({ id: 'whole', state: 'open' })]);
    await clickButton(page, 'road', await sceneButton(page, 'road', 'Test'));
    await waitForScene(page, 'test');
    // the test's pay lifts Theory over its first level, which the end shows (ft_1_79.AC7)
    await page.evaluate(() => (window.__game.registry.get('context') as { profiles: { addTrainerXp(skill: string, xp: number): Promise<unknown> } }).profiles.addTrainerXp('theory', 49.95));
    // one open dot an item, no words (d312)
    await expect.poll(async () => (await sceneTexts(page, 'test')).filter((t) => t === '•')).toHaveLength(8);
    await shot(page, '1-test-ask');
    await answerAll(page);
    await expect.poll(async () => (await shown(page)).result).toMatchObject({ items: 8, firstTry: 8 });
    expect((await shown(page)).passed).toBe(true);
    await expect.poll(async () => (await sceneTexts(page, 'test')).includes('✓8/8')).toBe(true);
    expect(await sceneTexts(page, 'test')).toContain('2');
    await page.screenshot({ path: 'test-results/skills-risen-test.png' });
    await shot(page, '2-test-passed');
    // kept in the knowledge document: the best share and a test record
    await expect.poll(() => page.evaluate(async () => ((await window.__game.registry.get('context').profiles.knowledge()) as { tests?: Record<string, number> }).tests?.['steps-test'])).toBe(1);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'road');
    await expect.poll(() => roadNodes(page)).toEqual([expect.objectContaining({ id: 'check', state: 'done' }), expect.objectContaining({ id: 'whole', state: 'suggested' })]);
    await shot(page, '3-road-after');
    expectNoErrors(errors);
  });

  test('core_16.AC5 a failed test takes nothing away and Again asks a new one; the gate on a link opens it from the road', async ({ page }) => {
    const errors = await roomWithPlan(page, true);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your road'));
    await waitForScene(page, 'road');
    await expect.poll(async () => (await roadNodes(page)).length).toBe(2);
    await shot(page, '4-road-gate');
    // the link's gate is a button of its own
    await clickButton(page, 'road', await sceneButton(page, 'road', 'Test'));
    await waitForScene(page, 'test');
    await expect.poll(() => current(page)).not.toBeNull();
    await answerAll(page, 0);
    await expect.poll(async () => (await shown(page)).result).toMatchObject({ items: 8, firstTry: 7 });
    expect((await shown(page)).passed).toBe(false);
    // short of the pass, the count it needs is shown under the result
    expect((await shown(page)).need).toBe('≥8/8');
    await expect.poll(() => page.evaluate(async () => ((await window.__game.registry.get('context').profiles.knowledge()) as { tests?: Record<string, number> }).tests?.['steps-test'])).toBe(7 / 8);
    await clickButton(page, 'test', await sceneButton(page, 'test', 'Again'));
    await expect.poll(async () => (await shown(page)).result).toBeNull();
    expect((await shown(page)).dots.every((d) => d === 'open')).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_57.AC5 a power user\'s grade 5 answers the test, then the one Again asks, every item right first time', async ({ page }) => {
    const errors = await roomWithPlan(page, false);
    await becomePowerUser(page);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your road'));
    await waitForScene(page, 'road');
    await clickButton(page, 'road', await sceneButton(page, 'road', 'Test'));
    await waitForScene(page, 'test');
    await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(5));
    await expect.poll(async () => (await shown(page)).result, { timeout: 30_000 }).toMatchObject({ items: 8, firstTry: 8 });
    // a new test is a new run: the auto-player answers it too
    await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(null));
    await clickButton(page, 'test', await sceneButton(page, 'test', 'Again'));
    await expect.poll(async () => (await shown(page)).result).toBeNull();
    await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(5));
    await expect.poll(async () => (await shown(page)).result, { timeout: 30_000 }).toMatchObject({ items: 8, firstTry: 8 });
    await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(null));
    expectNoErrors(errors);
  });
});
