// Covers ft_0_17.AC13, ft_1_10.AC14, ft_0_10.AC7.
// The note-name and ear trainers pay a run of right answers 1 XP, then 2, up to 10, and a wrong one starts the run again;
// leaving any of the four trainers after five or more items shows the session's summary, in symbols and numbers, and keeps
// the session on the profile for the next summary to compare with.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openFromStand, openGame, playWithVirtualPiano as playTogether, profileButton, totalXp, waitForScene } from './helpers';

/** Keys played one press after another: keys within a short window are one press (ft_0_17.AC8). */
const playWithVirtualPiano = async (page: Page, midis: number[]) => {
  for (const midi of midis) {
    await page.waitForTimeout(60);
    await playTogether(page, [midi]);
  }
};
const holdTogether = (page: Page, keys: number[]) => page.evaluate((notes) => {
  for (const midi of notes) window.__virtualDevice!.press(midi, 80);
  for (const midi of notes) window.__virtualDevice!.release(midi);
}, keys);

const noteTarget = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { round: { target: number } }).round.target);
const wrongKey = (midi: number) => (midi + 1 <= 96 ? midi + 1 : midi - 1);
const sessions = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.trainerSessions as { trainer: string; items: number; firstTry: number; xp: number; best: number }[]);
const summaryLines = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('trainerSummary') as unknown as { linesShown: string[] }).linesShown);

const openTrainer = async (page: Page, stand: string, scene: string) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
  await waitForScene(page, 'profile');
  // a reader at level 5 of the reading ladder: the first step's keys (C4 to G4, levels 1 to 4) pay neither the gap rule's
  // bonus nor its cut (ft_0_10.AC12), so the run's own numbers show
  await page.evaluate(() => {
    const profiles = window.__game.registry.get('context').profiles as { active: { ladderLevels?: Record<string, number> } };
    profiles.active = { ...profiles.active, ladderLevels: { reading: 5 } };
  });
  await openFromStand(page, stand);
  await waitForScene(page, scene);
  // the note-name trainer opens on the reading level's step, which also asks the next level's new keys (a gap bonus that
  // depends on the keys drawn): the first step instead, so every run pays its own numbers
  if (scene === 'noteTrainer') await page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { startRound(index: number): void }).startRound(0));
  return errors;
};

/** Leave with Esc, as a student does; the summary opens over the trainer when the visit was a session. */
const leave = async (page: Page) => {
  await page.keyboard.press('Escape');
};

test.describe('trainer XP runs and session summaries', () => {
  test('ft_0_17.AC13 right names in a row pay 1, 2, 3 XP; a wrong press pays nothing and the run starts again at 1', async ({ page }) => {
    const errors = await openTrainer(page, 'Note names', 'noteTrainer');
    const before = await totalXp(page);
    for (let i = 0; i < 3; i++) await playWithVirtualPiano(page, [await noteTarget(page)]);
    expect(await totalXp(page)).toBe(before + 1 + 2 + 3);
    await playWithVirtualPiano(page, [wrongKey(await noteTarget(page))]);
    await playWithVirtualPiano(page, [await noteTarget(page)]); // the name was given away: 0 XP
    expect(await totalXp(page)).toBe(before + 6);
    await playWithVirtualPiano(page, [await noteTarget(page)]);
    expect(await totalXp(page)).toBe(before + 6 + 1);
    expectNoErrors(errors);
  });

  test('ft_1_10.AC14 questions found with no wrong key in a row pay 1, 2 XP; one with a wrong key pays nothing and the run starts again', async ({ page }) => {
    const errors = await openTrainer(page, 'Ear training', 'earTrainer');
    const notes = () => page.evaluate(() => (window.__game.scene.getScene('earTrainer') as unknown as { notes: number[] }).notes);
    const before = await totalXp(page);
    await playWithVirtualPiano(page, await notes());
    expect(await totalXp(page)).toBe(before + 1);
    await page.waitForTimeout(700);
    await playWithVirtualPiano(page, [60]); // any key goes on
    await page.waitForTimeout(700);
    await playWithVirtualPiano(page, await notes());
    expect(await totalXp(page)).toBe(before + 1 + 2);
    await page.waitForTimeout(700);
    await playWithVirtualPiano(page, [60]);
    await page.waitForTimeout(700);
    const third = await notes();
    await playWithVirtualPiano(page, [wrongKey(third[0]!), ...third]);
    expect(await totalXp(page)).toBe(before + 3); // found with a wrong key: no XP, the run ends
    await page.waitForTimeout(700);
    await playWithVirtualPiano(page, [60]);
    await page.waitForTimeout(700);
    await playWithVirtualPiano(page, await notes());
    expect(await totalXp(page)).toBe(before + 3 + 1);
    expectNoErrors(errors);
  });

  test('ft_0_10.AC7 leaving the note-name trainer after a session shows its XP, items, first tries and longest run, then the room; the session is kept', async ({ page }) => {
    const errors = await openTrainer(page, 'Note names', 'noteTrainer');
    for (let i = 0; i < 6; i++) await playWithVirtualPiano(page, [await noteTarget(page)]);
    await playWithVirtualPiano(page, [wrongKey(await noteTarget(page))]);
    await leave(page);
    await waitForScene(page, 'trainerSummary');
    // 1 + 2 + 3 + 4 + 5 + 6 XP, seven items asked, six of them right the first time, the longest run six; nothing to compare with yet
    expect(await summaryLines(page)).toEqual(['+21 XP', '7', '✓86%', '✓×6']);
    expect(await sessions(page)).toEqual([expect.objectContaining({ trainer: 'note', items: 7, firstTry: 6, xp: 21, best: 6 })]);
    await page.waitForTimeout(700);
    await page.keyboard.press('Space');
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });

  test('ft_0_10.AC7 a visit of fewer than five items is no session: no summary, nothing kept', async ({ page }) => {
    const errors = await openTrainer(page, 'Note names', 'noteTrainer');
    for (let i = 0; i < 2; i++) await playWithVirtualPiano(page, [await noteTarget(page)]);
    await leave(page);
    await waitForScene(page, 'profile');
    expect(await sessions(page)).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_0_10.AC7 with two earlier sessions every value stands beside the average of the latest ones: ▲ above it, ▼ below it', async ({ page }) => {
    const errors = await openTrainer(page, 'Note names', 'noteTrainer');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      for (const xp of [5, 7]) await profiles.addTrainerSession({ trainer: 'note', at: new Date().toISOString(), ms: 1000, items: 10, firstTry: 9, xp, best: 9 });
    });
    for (let i = 0; i < 6; i++) await playWithVirtualPiano(page, [await noteTarget(page)]);
    await leave(page);
    await waitForScene(page, 'trainerSummary');
    // 21 XP against an average of 6, the same share right (100 % against 90 %), a run of 6 against 9
    expect(await summaryLines(page)).toEqual(['+21 XP ▲ 6', '6', '✓100% ▲ 90', '✓×6 ▼ 9']);
    expect(await sessions(page)).toHaveLength(3);
    await page.waitForTimeout(700);
    await page.keyboard.press('Space');
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });

  test('ft_0_10.AC7 the ear trainer ends in a summary too, with its XP', async ({ page }) => {
    const errors = await openTrainer(page, 'Ear training', 'earTrainer');
    const notes = () => page.evaluate(() => (window.__game.scene.getScene('earTrainer') as unknown as { notes: number[] }).notes);
    for (let i = 0; i < 5; i++) {
      await playWithVirtualPiano(page, await notes());
      await page.waitForTimeout(700);
      await playWithVirtualPiano(page, [60]);
      await page.waitForTimeout(700);
    }
    await leave(page);
    await waitForScene(page, 'trainerSummary');
    // five right answers pay 1 + 2 + 3 + 4 + 5 times how new or due each random key is today (ft_0_10.AC11), so the sum varies
    const [xp, ...rest] = await summaryLines(page);
    expect(xp).toMatch(/^\+\d+ XP$/);
    expect(rest).toEqual(['5', '✓100%', '✓×5']);
    await page.waitForTimeout(700);
    await page.keyboard.press('Space');
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });

  test('ft_0_10.AC7 the scale trainer ends in a summary with how even the tempo was', async ({ page }) => {
    const errors = await openTrainer(page, 'Scales and chords', 'shapeTrainer');
    const scale = [60, 62, 64, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 62, 60];
    await playWithVirtualPiano(page, scale);
    await leave(page);
    await waitForScene(page, 'trainerSummary');
    const lines = await summaryLines(page);
    expect(lines[0]).toMatch(/^\+\d+ XP$/);
    expect(lines.slice(1, 3)).toEqual(['15', '✓100%']);
    expect(lines.at(-1)).toMatch(/^♩\d+%$/);
    await page.waitForTimeout(700);
    await page.keyboard.press('Space');
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });

  test('ft_0_10.AC7 the chord trainer ends in a summary too', async ({ page }) => {
    const errors = await openTrainer(page, 'Chord from its name', 'chordTrainer');
    for (let i = 0; i < 5; i++) {
      const chord = await page.evaluate(() => (window.__game.scene.getScene('chordTrainer') as unknown as { round: { target(): { pitchClasses: number[] } } }).round.target().pitchClasses);
      await holdTogether(page, chord.map((pc) => 60 + pc));
      await page.waitForTimeout(80);
    }
    await leave(page);
    await waitForScene(page, 'trainerSummary');
    expect((await summaryLines(page))[1]).toBe('5');
    await page.waitForTimeout(700);
    await page.keyboard.press('Space');
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });
});
