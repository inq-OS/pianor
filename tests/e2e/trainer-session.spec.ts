// Covers ft_0_17.AC13, ft_1_10.AC14, ft_0_10.AC7.
// The note-name and ear trainers pay a note by its own right answers, all of its 10 XP at the third quick one; a wrong one pays nothing;
// leaving any of the four trainers after five or more items shows the session's summary, in symbols and numbers, and keeps
// the session on the profile for the next summary to compare with.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScene, clickButton, expectNoErrors, openFromStand, openGame, playWithVirtualPiano as playTogether, profileButton, totalXp, waitForScene } from './helpers';

/** Keys played one press after another: keys within a short window are one press (ft_0_17.AC8). */
const playWithVirtualPiano = async (page: Page, midis: number[]) => {
  for (const midi of midis) {
    await page.waitForTimeout(60);
    await playTogether(page, [midi]);
  }
};
/** Stamped at one moment, as a piano sends them. */
const holdTogether = (page: Page, keys: number[]) => page.evaluate((notes) => {
  const at = performance.now();
  for (const midi of notes) window.__virtualDevice!.press(midi, 80, at);
  for (const midi of notes) window.__virtualDevice!.release(midi);
}, keys);

const noteTarget = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { round: { target: number } }).round.target);
const wrongKey = (midi: number) => (midi + 1 <= 96 ? midi + 1 : midi - 1);
const sessions = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.trainerSessions as { trainer: string; items: number; firstTry: number; xp: number; best: number }[]);
const summaryLines = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('trainerSummary') as unknown as { linesShown: string[] }).linesShown);

/** What this test's answers pay (ft_0_10.AC11), all of them quick: a note's own first, second and third right one 1, 2 and all of its 10 XP in all; after a miss, 4 at the third and all at the sixth. */
class Paid {
  private readonly notes = new Map<string, { run: number; missed: boolean; had: number }>();
  private sum = 0;

  /** The whole XP paid so far; a half waits for the next. */
  get total(): number {
    return Math.floor(this.sum);
  }

  right(item: string): number {
    const note = this.of(item);
    note.run += 1;
    return this.pay(note, note.run >= (note.missed ? 6 : 3) ? 10 : [0, 1, 2, 4][Math.min(3, note.run)]!);
  }

  /** Missed: `half` when it was found after one wrong key and its name was not given away. */
  missed(item: string, half = false): number {
    const note = this.of(item);
    Object.assign(note, { run: 0, missed: true });
    return this.pay(note, half ? 0.5 : 0);
  }

  private of(item: string) {
    const note = this.notes.get(item) ?? { run: 0, missed: false, had: 0 };
    this.notes.set(item, note);
    return note;
  }

  private pay(note: { had: number }, upTo: number): number {
    this.sum += Math.max(0, upTo - note.had);
    note.had = Math.max(note.had, upTo);
    return this.total;
  }
}
/** The step's XP as the trainer's bar shows it (ft_0_10.AC15). */
const pot = (page: Page, scene: string) => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { potShown: { paid: number; full: number } | null }).potShown, scene);

const openTrainer = async (page: Page, stand: string, scene: string) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
  await waitForScene(page, 'profile');
  await openFromStand(page, stand);
  await waitForScene(page, scene);
  // the note-name trainer opens on the reading level's step, a few keys: the first step's five instead
  if (scene === 'noteTrainer') await page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { startRound(index: number): void }).startRound(0));
  return errors;
};

/** Leave with Esc, as a student does; the summary opens over the trainer when the visit was a session. */
const leave = async (page: Page) => {
  await page.keyboard.press('Escape');
};

test.describe('trainer XP runs and session summaries', () => {
  test('ft_0_17.AC13 ft_0_10.AC11 a right name pays by that note\'s own right answers; a wrong press pays nothing, nor does the name it gave away', async ({ page }) => {
    const errors = await openTrainer(page, 'Note names', 'noteTrainer');
    const before = await totalXp(page);
    const paid = new Paid();
    for (let i = 0; i < 6; i++) {
      const target = await noteTarget(page);
      await playWithVirtualPiano(page, [target]);
      expect(await totalXp(page)).toBe(before + paid.right(`${target}`));
    }
    // five names of 10 XP each on the step: the bar shows what they have paid (ft_0_10.AC15)
    expect(await pot(page, 'noteTrainer')).toEqual({ paid: paid.total, full: 50 });
    const missed = await noteTarget(page);
    await playWithVirtualPiano(page, [wrongKey(missed)]);
    await playWithVirtualPiano(page, [missed]); // the name was given away: 0 XP
    paid.missed(`${missed}`);
    expect(await totalXp(page)).toBe(before + paid.total);
    const next = await noteTarget(page);
    await playWithVirtualPiano(page, [next]);
    expect(await totalXp(page)).toBe(before + paid.right(`${next}`));
    expectNoErrors(errors);
  });

  test('ft_1_10.AC14 a question found with no wrong key pays by that note\'s own right answers; one with a wrong key half of a first one\'s XP', async ({ page }) => {
    const errors = await openTrainer(page, 'Ear training', 'earTrainer');
    const notes = () => page.evaluate(() => (window.__game.scene.getScene('earTrainer') as unknown as { notes: number[] }).notes);
    const before = await totalXp(page);
    const paid = new Paid();
    const first = await notes();
    await playWithVirtualPiano(page, first);
    expect(await totalXp(page)).toBe(before + paid.right(first.join()));
    await page.waitForTimeout(700);
    await playWithVirtualPiano(page, [60]); // any key goes on
    await page.waitForTimeout(700);
    const second = await notes();
    await playWithVirtualPiano(page, second);
    expect(await totalXp(page)).toBe(before + paid.right(second.join()));
    await page.waitForTimeout(700);
    await playWithVirtualPiano(page, [60]);
    await page.waitForTimeout(700);
    const third = await notes();
    await playWithVirtualPiano(page, [wrongKey(third[0]!), ...third]);
    expect(await totalXp(page)).toBe(before + paid.missed(third.join(), true)); // found with a wrong key: half an XP at most
    await page.waitForTimeout(700);
    await playWithVirtualPiano(page, [60]);
    await page.waitForTimeout(700);
    const fourth = await notes();
    await playWithVirtualPiano(page, fourth);
    expect(await totalXp(page)).toBe(before + paid.right(fourth.join()));
    expectNoErrors(errors);
  });

  test('ft_0_10.AC7 leaving the note-name trainer after a session shows its XP, items, first tries and longest run, then the room; the session is kept', async ({ page }) => {
    const errors = await openTrainer(page, 'Note names', 'noteTrainer');
    const paid = new Paid();
    for (let i = 0; i < 6; i++) {
      const target = await noteTarget(page);
      await playWithVirtualPiano(page, [target]);
      paid.right(`${target}`);
    }
    await playWithVirtualPiano(page, [wrongKey(await noteTarget(page))]);
    await leave(page);
    await waitForScene(page, 'trainerSummary');
    // the XP of six right names in a row, seven items asked, six of them right the first time, the longest run six; nothing to compare with yet
    expect(await summaryLines(page)).toEqual([`+${paid.total} XP`, 'reading 1', '7', '✓86%', '✓×6']);
    expect(await sessions(page)).toEqual([expect.objectContaining({ trainer: 'note', items: 7, firstTry: 6, xp: paid.total, best: 6 })]);
    await page.waitForTimeout(700);
    await page.keyboard.press('Space');
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });

  test('ft_0_10.AC7 a student who plays on as the trainer is left still sees the summary; a key after a quiet moment closes it', async ({ page }) => {
    const errors = await openTrainer(page, 'Note names', 'noteTrainer');
    for (let i = 0; i < 5; i++) await playWithVirtualPiano(page, [await noteTarget(page)]);
    // two seconds of notes a quarter of a second apart, from the moment the summary comes: the page itself waits for it, as on a
    // slow machine a call from here comes after the first moment in which nothing closes it; each key has the time a student
    // presses it, as a piano's own keys do, however late the page gets to it
    const played = page.evaluate(async () => {
      const shown = () => window.__game.scene.getScenes(true).some((scene) => scene.scene.key === 'trainerSummary');
      while (!shown()) await new Promise((resolve) => setTimeout(resolve, 10));
      const from = performance.now();
      for (let i = 0; i < 8; i++) {
        window.__virtualDevice!.press(60 + (i % 5), 80, from + 250 * i);
        window.__virtualDevice!.release(60 + (i % 5), from + 250 * i + 50);
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      return shown();
    });
    await leave(page);
    const stood = await played;
    expect(stood).toBe(true);
    await page.waitForTimeout(1500);
    await playWithVirtualPiano(page, [60]);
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

  test('ft_0_10.AC7 with two earlier sessions every value but the XP stands beside the average of the latest ones: ▲ above it, ▼ below it', async ({ page }) => {
    const errors = await openTrainer(page, 'Note names', 'noteTrainer');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      for (const xp of [5, 7]) await profiles.addTrainerSession({ trainer: 'note', at: new Date().toISOString(), ms: 1000, items: 10, firstTry: 9, xp, best: 9 });
    });
    for (let i = 0; i < 6; i++) await playWithVirtualPiano(page, [await noteTarget(page)]);
    await leave(page);
    await waitForScene(page, 'trainerSummary');
    // the share right 100 % against 90 %, a run of 6 against 9; the XP against nothing: a step pays less the more of it is known
    const [xp, ...rest] = await summaryLines(page);
    expect(xp).toMatch(/^\+\d+ XP$/);
    expect(rest).toEqual(['reading 1', '6', '✓100% ▲ 90', '✓×6 ▼ 9']);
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
    // the same note asked again pays more than a new one (ft_0_10.AC11), so the sum varies with the questions
    const [xp, ...rest] = await summaryLines(page);
    expect(xp).toMatch(/^\+\d+ XP$/);
    expect(rest).toEqual(['ear 1', '5', '✓100%', '✓×5']);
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
    await page.screenshot({ path: 'test-results/trainer-summary.png' });
    expect(lines[0]).toMatch(/^\+\d+ XP$/);
    expect(lines.slice(1, 4)).toEqual(['technique 1', '15', '✓100%']);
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
    expect((await summaryLines(page)).slice(1, 3)).toEqual(['theory 1', '5']);
    await page.waitForTimeout(700);
    await page.keyboard.press('Space');
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });

  for (const [name, scene] of [['Note names', 'noteTrainer'], ['Ear training', 'earTrainer'], ['Scales and chords', 'shapeTrainer'], ['Chord from its name', 'chordTrainer']] as const) {
    test(`the way out of the trainer works on a second visit too: ${scene}`, async ({ page }) => {
      const errors = await openTrainer(page, name, scene);
      await leave(page);
      await waitForScene(page, 'profile');
      await openFromStand(page, name);
      await waitForScene(page, scene);
      await leave(page);
      await expect.poll(() => activeScene(page), { timeout: 15_000 }).toBe('profile');
      expectNoErrors(errors);
    });
  }
});
