import type { Page } from '@playwright/test';
import { clickButton, expectNoErrors, openGame, profileButton, sceneButton, waitForScene } from './helpers';
import { expect, test } from './fixtures';

/**
 * The teacher's report and marks per topic (ft_1_43 rule 6 inside the game, core_14.AC7): from the menu through the
 * teacher's gate to the Marks page, the topics of the player's plan listed with their rung and results, a mark set and seen
 * beside the one kept before, and Keep writing it into the player's knowledge.
 */

async function toMarks(page: Page) {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
  // the player has the first steps plan on their road
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context');
    const player = (window.__game.scene.getScene('teacher') as unknown as { player: string }).player;
    const curriculum = (await profiles.curriculumOf(player)) ?? { base: 85, calendar: [], pieces: [] };
    await profiles.saveCurriculum(player, { ...curriculum, plans: [{ plan: 'first-steps' }] });
  });
  await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Marks'));
  await waitForScene(page, 'teacherMarks');
  return errors;
}

type Report = { topic: string; rung: string; marks: Record<string, number> };
const reports = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('teacherMarks') as unknown as { reports: Report[] }).reports);
const marking = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('teacherMarks') as unknown as { marking: { topic: string | null; draft: Record<string, number> } }).marking);

test.describe('the teacher\'s marks (core_14.AC7)', () => {
  test('core_14.AC7 the teacher sees the plan\'s topics, sets a mark for touch, sees it before Keep, and Keep writes it as the player\'s evidence', async ({ page }) => {
    const errors = await toMarks(page);
    await expect.poll(async () => (await reports(page)).map((r) => r.topic)).toEqual(['D1', 'D2']);
    expect((await marking(page)).topic).toBe('D1');
    // the first row of 1 to 4 is touch: its 3
    const threes = await page.evaluate(() => (window.__game.scene.getScene('teacherMarks').buttons as { options: { label: string } }[]).map((b, i) => [b.options.label, i] as const).filter(([l]) => l === '3').map(([, i]) => i));
    expect(threes).toHaveLength(3);
    await clickButton(page, 'teacherMarks', threes[0]!);
    expect((await marking(page)).draft).toEqual({ touch: 3 });
    // nothing is kept before Keep (d286)
    expect((await reports(page))[0]!.marks).toEqual({});
    await clickButton(page, 'teacherMarks', await sceneButton(page, 'teacherMarks', 'Keep'));
    await expect.poll(async () => (await reports(page))[0]!.marks).toEqual({ touch: 3 });
    expect((await marking(page)).draft).toEqual({});
    const kept = await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const player = (window.__game.scene.getScene('teacherMarks') as unknown as { player: string }).player;
      return ((await profiles.knowledgeOf(player)) as { evidence: { source: string; ref: string; teacherMark?: number; topics: string[] }[] }).evidence.filter((e) => e.source === 'teacher');
    });
    expect(kept).toEqual([expect.objectContaining({ ref: 'touch', teacherMark: 3, topics: ['D1'] })]);
    expectNoErrors(errors);
  });

  test('core_14.AC7 marks set on one topic stay when the teacher picks another, and Keep keeps both topics\' marks (d286)', async ({ page }) => {
    const errors = await toMarks(page);
    await expect.poll(async () => (await reports(page)).map((r) => r.topic)).toEqual(['D1', 'D2']);
    const firstThree = () => page.evaluate(() => (window.__game.scene.getScene('teacherMarks').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label === '3'));
    await clickButton(page, 'teacherMarks', await firstThree());
    expect((await marking(page)).draft).toEqual({ touch: 3 });
    const d2 = await page.evaluate(() => (window.__game.scene.getScene('teacherMarks').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label.startsWith('Whole steps')));
    await clickButton(page, 'teacherMarks', d2);
    expect((await marking(page))).toEqual({ topic: 'D2', draft: {} });
    // the first topic's row carries the dot of marks not kept yet
    const dotted = await page.evaluate(() => (window.__game.scene.getScene('teacherMarks').buttons as { options: { label: string } }[]).some((b) => b.options.label.includes('•')));
    expect(dotted).toBe(true);
    await clickButton(page, 'teacherMarks', await firstThree());
    await clickButton(page, 'teacherMarks', await sceneButton(page, 'teacherMarks', 'Keep'));
    await expect.poll(async () => (await reports(page)).map((r) => r.marks)).toEqual([{ touch: 3 }, { touch: 3 }]);
    expectNoErrors(errors);
  });

  test('core_14.AC7 Back with marks not kept says so first, and a second Back leaves without keeping them (d286)', async ({ page }) => {
    const errors = await toMarks(page);
    await expect.poll(async () => (await reports(page)).map((r) => r.topic)).toEqual(['D1', 'D2']);
    const three = await page.evaluate(() => (window.__game.scene.getScene('teacherMarks').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label === '3'));
    await clickButton(page, 'teacherMarks', three);
    await page.keyboard.press('Escape');
    expect((await marking(page)).draft).toEqual({ touch: 3 });
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key))).toContain('teacherMarks');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'teacher');
    // nothing was kept
    const kept = await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const player = (window.__game.scene.getScene('teacher') as unknown as { player: string }).player;
      return ((await profiles.knowledgeOf(player)) as { evidence: { source: string }[] }).evidence.filter((e) => e.source === 'teacher');
    });
    expect(kept).toEqual([]);
    expectNoErrors(errors);
  });
});
