import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, sceneButton, sceneTexts, waitForScene } from './helpers';

/** The statistics of a curriculum piece, opened from its marks on the teacher's Homework page (ft_1_26.AC5). */

type Shown = { shown: { stats: { count: number; median: number | null; histogram: number[] }; plays: unknown[]; hands: object; trend: object | null; status: { predicted: number | null } } | null };
const shown = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('teacherStats') as unknown as Shown).shown);

const shoot = async (page: Page, name: string) => {
  if (process.env.PREVIEW_DIR) await page.screenshot({ path: `${process.env.PREVIEW_DIR}/${name}.png` });
};

/** Little Steps played whole on twelve days, getting better, the last four in Tempo mode; due in ten days. Then Homework. */
async function homework(page: Page) {
  await page.evaluate(async () => {
    const { profiles, teacher } = window.__game.registry.get('context');
    const day = 86_400_000, now = Date.now();
    const plays = Array.from({ length: 12 }, (_, i) => ({ ago: 23 - 2 * i, right: 1 + Math.floor((i * 3) / 12) + (i % 3 === 2 ? 1 : 0), mode: i < 8 ? 'wait' : 'tempo' }));
    await profiles.recordBarPlays(plays.flatMap(({ ago, right, mode }) => [0, 1, 2, 3].map((bar) => ({
      at: new Date(now - ago * day + bar * 1000).toISOString(), pieceId: 'little-steps', bar, notes: 4, firstTry: right, timing: mode === 'tempo' ? 80 : null, mode, tempoPercent: mode === 'tempo' ? 75 : 100, section: null, misses: [],
      hands: { RH: { notes: 2, firstTry: Math.min(2, right), ...(mode === 'tempo' ? { onTime: 2 } : {}) }, LH: { notes: 2, firstTry: Math.max(0, right - 2), ...(mode === 'tempo' ? { onTime: 1 } : {}) } },
    }))));
    const due = new Date(now + 10 * day);
    const deadline = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`;
    await profiles.saveCurriculum(profiles.profile.id, { base: 85, calendar: [], pieces: [{ piece: 'little-steps', deadline, priority: 5 }, { piece: 'breeze-run', deadline, priority: 1 }] });
    await teacher.lock.check('pianor');
    const scenes = window.__game.scene;
    for (const scene of scenes.getScenes(true)) scenes.stop(scene.scene.key);
    scenes.start('teacher', { player: profiles.profile.id, view: 'homework' });
  });
  await waitForScene(page, 'teacher');
}

const marksOf = (page: Page, title: string) =>
  page.evaluate((text) => (window.__game.scene.getScene('teacher').buttons as { options: { label: string } }[]).findIndex((b) => /^(Statistics|Statistika): /.test(b.options.label) && b.options.label.includes(text)), title);

test.describe('the statistics of a curriculum piece (ft_1_26.AC5)', () => {
  test('ft_1_26.AC5 the marks of a piece open its plays with their numbers, the trend and the choices of what is counted', async ({ page }) => {
    const errors = await openGame(page);
    await homework(page);
    await expect.poll(() => marksOf(page, 'Little Steps')).toBeGreaterThan(-1);
    await expect.poll(() => sceneTexts(page, 'teacher')).toContain('trend');
    await shoot(page, 'stats-1-homework');
    await clickButton(page, 'teacher', await marksOf(page, 'Little Steps'));
    await waitForScene(page, 'teacherStats');
    await expect.poll(async () => (await shown(page))?.stats.count).toBe(4);
    // it opens on the mode the student plays now, the one the list's level is measured in
    expect(await sceneTexts(page, 'teacherStats')).toEqual(expect.arrayContaining(['goal 90', 'today', 'last 10', '75%+']));
    await shoot(page, 'stats-2-tempo');
    // played whole, only never at the written tempo: that is said, not that the piece was never played
    await clickButton(page, 'teacherStats', await sceneButton(page, 'teacherStats', '100%+'));
    await expect.poll(async () => (await sceneTexts(page, 'teacherStats')).join(' ')).toContain('No play in this mode');
    await clickButton(page, 'teacherStats', await sceneButton(page, 'teacherStats', 'any tempo'));
    await clickButton(page, 'teacherStats', await sceneButton(page, 'teacherStats', 'any mode'));
    await expect.poll(async () => (await shown(page))?.stats.count).toBe(10);
    expect((await shown(page))!.plays).toHaveLength(12);
    expect((await shown(page))!.trend).not.toBeNull();
    expect((await sceneTexts(page, 'teacherStats')).some((text) => /^trend \d+ ± \d+ at the deadline$/.test(text))).toBe(true);
    await shoot(page, 'stats-3-both');
    await clickButton(page, 'teacherStats', await sceneButton(page, 'teacherStats', '14 days'));
    await expect.poll(async () => (await shown(page))?.stats.count).toBe(7);
    await clickButton(page, 'teacherStats', await sceneButton(page, 'teacherStats', '100%+'));
    await expect.poll(async () => (await shown(page))?.stats.count).toBe(3);
    await clickButton(page, 'teacherStats', await sceneButton(page, 'teacherStats', 'Back'));
    await waitForScene(page, 'teacher');
    await expect.poll(() => marksOf(page, 'Breeze Run')).toBeGreaterThan(-1);
    // a piece never played whole says so
    await clickButton(page, 'teacher', await marksOf(page, 'Breeze Run'));
    await waitForScene(page, 'teacherStats');
    await expect.poll(async () => (await sceneTexts(page, 'teacherStats')).join(' ')).toContain('Not played whole yet.');
    await shoot(page, 'stats-4-none');
    expectNoErrors(errors);
  });

  test('ft_1_26.AC5 reads in Estonian', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'et');
    await homework(page);
    await expect.poll(() => marksOf(page, '')).toBeGreaterThan(-1);
    await clickButton(page, 'teacher', await marksOf(page, ''));
    await waitForScene(page, 'teacherStats');
    await clickButton(page, 'teacherStats', await sceneButton(page, 'teacherStats', 'iga viis'));
    await expect.poll(async () => (await shown(page))?.stats.count).toBe(10);
    await shoot(page, 'stats-5-et');
    expectNoErrors(errors);
  });
});
