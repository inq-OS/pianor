import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, goToMainMenu, openGame, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';

type Errand = { picture: string; words: string; snippet?: { from: number; to: number; startBpm: number; stepBpm: number; goalBpm: number; goalLaps: number }; progress?: { bpm: number; streak: number } };
type List = { id: string; player: string; state: string; errands: Errand[] };

/** Taps bar `bar` (0-based) of the staff the snippet page shows, as a press on it would. */
async function tapBar(page: Page, bar: number): Promise<void> {
  await page.evaluate((bar) => {
    const scene = window.__game.scene.getScene('teacherSnippet') as unknown as {
      staff: { layout: { bars: { index: number; x: number; width: number; system: number }[]; systems: { topLineY: number; bottomLineY: number }[] }; top: number };
      onTap(pointer: { x: number; y: number }): void;
    };
    const { layout, top } = scene.staff;
    const b = layout.bars[bar]!;
    const system = layout.systems[b.system]!;
    scene.onTap({ x: b.x + b.width / 2, y: top + (system.topLineY + system.bottomLineY) / 2 });
  }, bar);
}

const openLists = (page: Page) => page.evaluate(async () => {
  const { teacher, profiles } = window.__game.registry.get('context');
  const read = await teacher.home.readBook();
  const player = profiles.profile.id as string;
  return read.ok ? (read.book as { lists: List[] }).lists.filter((l) => l.player === player && l.state !== 'prized' && l.state !== 'withdrawn') : null;
});

test.describe('snippet missions: the teacher writes and sends one (ft_Y_21, d318)', () => {
  test('ft_Y_21.AC1 ft_Y_21.AC2 the teacher picks a piece, marks two bars on its staff, sets the goal, previews and sends it as a list', async ({ page }) => {
    const errors = await openGame(page);
    await goToMainMenu(page);
    await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Snippet'));
    await waitForScene(page, 'teacherSnippet');
    await expect.poll(() => sceneTexts(page, 'teacherSnippet')).toContain('Snippet: pick a piece');
    const au = await page.evaluate(() => (window.__game.scene.getScene('teacherSnippet').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label.startsWith('Au Clair')));
    await clickButton(page, 'teacherSnippet', au);
    await expect.poll(async () => (await sceneTexts(page, 'teacherSnippet')).join(' ')).toContain('Tap the first bar, then the last');
    // nothing can go on before both bars are marked (no silent step, d286)
    const next = await sceneButton(page, 'teacherSnippet', 'Next');
    expect(await page.evaluate((i) => (window.__game.scene.getScene('teacherSnippet').buttons as { options: { disabled?: boolean } }[])[i]!.options.disabled, next)).toBe(true);
    await tapBar(page, 3);
    await tapBar(page, 2);
    await page.screenshot({ path: 'test-results/snippet-1-bars.png' });
    await clickButton(page, 'teacherSnippet', await sceneButton(page, 'teacherSnippet', 'Next'));
    await expect.poll(() => sceneTexts(page, 'teacherSnippet')).toContain('3-4');
    // the step stays at most +5: one more press changes nothing
    const plus = await page.evaluate(() => (window.__game.scene.getScene('teacherSnippet').buttons as { options: { label: string } }[]).flatMap((b, i) => (b.options.label === '+1' ? [i] : [])));
    await clickButton(page, 'teacherSnippet', plus[1]!);
    await expect.poll(() => sceneTexts(page, 'teacherSnippet')).toContain('+5');
    await page.screenshot({ path: 'test-results/snippet-2-form.png' });
    await clickButton(page, 'teacherSnippet', await sceneButton(page, 'teacherSnippet', 'Preview'));
    await expect.poll(async () => (await sceneTexts(page, 'teacherSnippet')).join(' ')).toContain('Bars 3-4');
    await page.screenshot({ path: 'test-results/snippet-3-preview.png' });
    // the shared book of the local server: a list this player left open from an earlier run is taken back first
    await page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      await teacher.home.change((book: { lists: List[] }) => ({ ok: true, book: { ...book, lists: book.lists.map((l) => (l.player === player && ['sent', 'delivered'].includes(l.state) ? { ...l, state: 'withdrawn' } : l)) } }));
    });
    await clickButton(page, 'teacherSnippet', await sceneButton(page, 'teacherSnippet', 'Send'));
    await expect.poll(async () => (await sceneTexts(page, 'teacherSnippet')).join(' ')).toContain('Sent:');
    const lists = await openLists(page);
    expect(lists).toHaveLength(1);
    expect(lists![0]!.state).toBe('sent');
    expect(lists![0]!.errands).toEqual([expect.objectContaining({ picture: 'snippet', snippet: expect.objectContaining({ from: 3, to: 4, stepBpm: 5, goalLaps: 8 }), progress: expect.objectContaining({ streak: 0 }) })]);
    await page.screenshot({ path: 'test-results/snippet-4-sent.png' });
    // tidy: the list is taken back, so the shared book holds no open list for later tests
    await page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      await teacher.home.change((book: { lists: List[] }) => ({ ok: true, book: { ...book, lists: book.lists.map((l) => (l.player === player && ['sent', 'delivered'].includes(l.state) ? { ...l, state: 'withdrawn' } : l)) } }));
    });
    expectNoErrors(errors);
  });
});
