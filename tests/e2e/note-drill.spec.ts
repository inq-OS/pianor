// Covers ft_1_51.AC3, ft_1_51.AC6.
// The teacher's Notes page lists the notes a player reads worst, from the trainer and played pieces; Add puts the worst into
// the note drill, and the note trainer then shows the drill's button, whose drill asks those notes with no lives.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openFromStand, openGame, playWithVirtualPiano, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';

/** Answers kept for the active player as the trainer and played pieces keep them: F4 missed often, A4 slow, C4 read well. */
async function seedNotes(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context') as { profiles: { profile: { id: string }; keepNoteAnswers(a: unknown[], drill: boolean): Promise<boolean> } };
    const answers = [
      ...Array.from({ length: 8 }, () => ({ midi: 60, firstTry: true, latencyMs: 900 })),
      ...Array.from({ length: 4 }, () => ({ midi: 65, firstTry: false })),
      ...Array.from({ length: 2 }, () => ({ midi: 65, firstTry: true, lateMs: 300 })),
      ...Array.from({ length: 5 }, () => ({ midi: 69, firstTry: true, latencyMs: 2800 })),
    ];
    await profiles.keepNoteAnswers(answers, false);
    return profiles.profile.id;
  });
}

/** The drill's cell shows the cards due; its tooltip names it. */
const CARDS = 'Note cards: the notes to practice, due today';

const drillOf = (page: Page, key: string) => page.evaluate((k) => {
  const scene = window.__game.scene.getScene(k) as unknown as { shown?: { drill: { item: string }[] } | null; book?: { drill: { item: string }[] } | null };
  return (scene.shown ?? scene.book)?.drill.map((c) => Number(c.item.replace('note:', ''))) ?? null;
}, key);

test.describe('problem notes and the note drill (ft_1_51)', () => {
  test('ft_1_51.AC6 ft_1_51.AC3 the Notes page ranks the notes worst first, and Add puts the worst into the drill', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en');
    await page.evaluate(async () => {
      const context = window.__game.registry.get('context');
      await context.teacher.lock.check('pianor');
    });
    const id = await seedNotes(page);
    await page.evaluate((player) => {
      const running = window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } };
      running.scene.start('teacherNotes', { player });
    }, id);
    await waitForScene(page, 'teacherNotes');
    await expect.poll(() => drillOf(page, 'teacherNotes')).toEqual([]);
    const texts = await sceneTexts(page, 'teacherNotes');
    // F4 (missed 4 of 6) and A4 (three times the usual time) above C4
    const order = ['F4', 'A4', 'C4'].map((n) => texts.indexOf(n));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    await clickButton(page, 'teacherNotes', await sceneButton(page, 'teacherNotes', 'Add 2'));
    await expect.poll(() => drillOf(page, 'teacherNotes')).toEqual([65, 69]);
    expect(await sceneTexts(page, 'teacherNotes')).toContain('* F4');
    await clickButton(page, 'teacherNotes', await sceneButton(page, 'teacherNotes', 'Empty'));
    await expect.poll(() => drillOf(page, 'teacherNotes')).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_1_51.AC6 the note trainer shows the drill once it holds a note, and its drill asks those notes with no lives', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await openFromStand(page, 'Note names');
    await waitForScene(page, 'noteTrainer');
    expect(await sceneButton(page, 'noteTrainer', CARDS)).toBe(-1);
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { addDrillNotes(m: number[]): Promise<boolean> } };
      await profiles.addDrillNotes([65, 69]);
    });
    // the trainer reads the drill when it opens
    await page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { scene: { restart(): void } }).scene.restart());
    await waitForScene(page, 'noteTrainer');
    await expect.poll(() => sceneButton(page, 'noteTrainer', CARDS)).toBeGreaterThan(-1);
    await clickButton(page, 'noteTrainer', await sceneButton(page, 'noteTrainer', CARDS));
    const round = () => page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { round: { target: number; lives: number; over: boolean; drill?: { queue: number[] } } }).round);
    await expect.poll(async () => (await round()).drill?.queue).toEqual([65, 69]);
    // a wrong key costs no life; the missed note comes back after the other
    await playWithVirtualPiano(page, [66]);
    await page.waitForTimeout(60);
    expect((await round()).lives).toBe(3);
    for (const midi of [65, 69, 65]) {
      await page.waitForTimeout(60);
      expect((await round()).target).toBe(midi);
      await playWithVirtualPiano(page, [midi]);
    }
    await expect.poll(async () => (await round()).over).toBe(true);
    // Again builds the next drill from the cards as just reviewed: both were answered today, so none is due any more
    await clickButton(page, 'noteTrainer', await sceneButton(page, 'noteTrainer', 'New round'));
    await expect.poll(async () => (await round()).over).toBe(false);
    const reps = await page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { book: { drill: { fsrs: { reps: number } }[] } }).book.drill.map((c) => c.fsrs.reps));
    expect(reps).toEqual([1, 1]);
    expect(await sceneTexts(page, 'noteTrainer')).toContain('0');
    expectNoErrors(errors);
  });
});
