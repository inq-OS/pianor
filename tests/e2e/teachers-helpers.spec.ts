import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, sceneButton, sceneTexts, waitForScene } from './helpers';

test.describe("the teacher's helpers (ft_1_55)", () => {
  test('ft_1_55.AC6 ft_1_55.AC7 a helper sent for today stands in the doorway, asks in symbols, and Play it opens the practice on its bars', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const d = new Date();
      const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const player = profiles.profiles[0].id as string;
      const due = new Date(d.getTime() + 5 * 86_400_000);
      const dueDay = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`;
      const plan = { schemaVersion: 1, id: 'helpers', nodes: [{ id: 'helper-1', kind: 'helper', ref: 'little-steps', bars: [1, 2], plays: 3 }], links: [] };
      const ok = await profiles.saveCurriculum(player, {
        base: 85, pieces: [], calendar: [],
        plans: [{ plan: 'helpers', own: plan }],
        assignments: [{ plan: 'helpers', node: 'helper-1', players: [player], opens: day, due: dueDay }],
        helpers: { 'helper-1': { sent: day, clean: 1, slips: 0 } },
      });
      if (!ok) throw new Error('the curriculum was not saved');
    });
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    // the room is read once the world is, and draws the helper then
    await page.waitForFunction(() => (window.__game.scene.getScene('profile').buttons as { options: { label: string } }[]).some((b) => b.options.label === 'Helper'));
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Helper'));
    // the ask is symbols only: the bars, then a tick for the play made and a ring for each still to make (d312)
    await expect.poll(() => sceneTexts(page, 'profile')).toContain('♪1-2  ✓○○');
    await page.screenshot({ path: 'test-results/helper-asks.png' });
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Play it'));
    await waitForScene(page, 'practice');
    const started = await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: { helper?: { id: string; plays: number; clean: number }; section?: { first: number; last: number } } }).startData);
    expect(started.helper).toMatchObject({ id: 'helper-1', plays: 3, clean: 1 });
    expect(started.section).toMatchObject({ first: 0, last: 1 });
    expectNoErrors(errors);
  });
});
