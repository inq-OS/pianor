// Covers ft_Y_13.AC7, ft_0_17.AC1, ft_0_17.AC2, ft_0_17.AC3, ft_0_17.AC4, ft_0_17.AC6, ft_0_17.AC8, ft_0_17.AC9, ft_0_17.AC11, ft_0_17.AC12, ft_0_17.AC13.
// The player's room opens the note-name trainer from the stand's panel (ft_1_08.AC11): one note on the staff with its name hidden, a wrong press costs a life
// (a heart goes grey) and puts the name on the note, three lost lives end the round (a key or the toolbar's loop starts a new
// one), and the B/H letter setting. Almost no text on the screen: hearts, not "Lives: 3"; no hints.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickAndRedraw, clickButton, expectNoErrors, openFromStand, openGame, profileButton, playWithVirtualPiano as playTogether, sceneTexts, totalXp, waitForScene } from './helpers';

/**
 * Keys played one press after another: keys within a short window are one press (AC8), so each press waits a little
 * longer than that window after the last.
 */
const playWithVirtualPiano = async (page: Page, midis: number[]) => {
  for (const midi of midis) {
    await page.waitForTimeout(60);
    await playTogether(page, [midi]);
  }
};

const target = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { round: { target: number } }).round.target);

/** A key next to the shown note, always on the keyboard: a wrong press. */
const wrongKey = (midi: number) => (midi + 1 <= 96 ? midi + 1 : midi - 1);

const openTrainer = async (page: Page) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
  await waitForScene(page, 'profile');
  await openFromStand(page, 'Note names');
  await waitForScene(page, 'noteTrainer');
  return errors;
};

/** The hearts as drawn, lit of total. */
const hearts = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { shownHearts: { lit: number; total: number } }).shownHearts);
/** The index of the toolbar item `n` (0 = the step, 1 = the letters, 2 = the new round's loop). */
/** The band's action `n` (0 the step, 1 New round once the lives are gone): its button's index. */
const bandAction = (page: Page, n: number) => page.evaluate((i) => {
  const scene = window.__game.scene.getScene('noteTrainer') as unknown as { buttons: unknown[]; toolbarButtons: { items: unknown[] } };
  return scene.buttons.indexOf(scene.toolbarButtons.items[i]);
}, n);
/** The letter naming, an item in the band (ft_1_20 rule 2): the button whose word is B or H. */
const namingItem = (page: Page) => page.evaluate(() =>
  (window.__game.scene.getScene('noteTrainer').buttons as { objects: { text?: string }[] }[]).findIndex((b) => b.objects.some((o) => o.text === 'B' || o.text === 'H')));
const stepIndex = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { stepIndex: number }).stepIndex);
/** A note name on the staff (B or H naming, a sharp or flat after it). */
const isNoteName = (text: string) => /^[A-H](#|b|♯|♭)?$/.test(text);

const lives = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { round: { lives: number } }).round.lives);

test.describe('note-name trainer (ft_0_17)', () => {
  test('ft_Y_13.AC7 Space brings the next round once the lives are gone, not before', async ({ page }) => {
    const errors = await openTrainer(page);
    for (const left of [2, 1, 0]) {
      await page.keyboard.press('Space');
      await playWithVirtualPiano(page, [wrongKey(await target(page))]);
      await expect.poll(() => lives(page)).toBe(left);
    }
    await page.keyboard.press('Space');
    await expect.poll(() => lives(page)).toBe(3);
    expectNoErrors(errors);
  });

  test('the room opens it, and the note name stays hidden until a wrong press', async ({ page }) => {
    const errors = await openTrainer(page);
    // only the band's step (the reading level, no number for a new player, ft_0_17.AC14) and letter naming have words (the player is in
    // the room, ft_1_20.AC13); what the step has paid of its XP (ft_0_10.AC15); no title, hint or lives text
    // three notes to begin with, each worth 10 (AC15), once the student's record is read
    await expect.poll(async () => [...(await sceneTexts(page, 'noteTrainer'))].sort()).toEqual(['0/30 XP', 'B']);
    expect(await hearts(page)).toEqual({ lit: 3, total: 3 });
    // no note name is drawn while the student has not pressed a wrong key (AC1): the B on the toolbar is the letter switch
    expect(await page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { wrong: unknown }).wrong)).toBeNull();
    expectNoErrors(errors);
  });

  test('a wrong press costs one heart and puts the name on the note; finding it then earns no XP, the next note read alone does (AC1, AC2, AC3, AC9)', async ({ page }) => {
    const errors = await openTrainer(page);
    const namesBefore = (await sceneTexts(page, 'noteTrainer')).filter(isNoteName).length;
    const midi = await target(page);
    await playWithVirtualPiano(page, [wrongKey(midi)]);
    expect(await lives(page)).toBe(2);
    expect(await hearts(page)).toEqual({ lit: 2, total: 3 });
    // the name now stands on the note, and the key played stands beside it as a named ghost note (d312): two more letters
    expect((await sceneTexts(page, 'noteTrainer')).filter(isNoteName).length).toBe(namesBefore + 2);

    const before = await totalXp(page);
    await playWithVirtualPiano(page, [await target(page)]);
    expect((await sceneTexts(page, 'noteTrainer')).filter(isNoteName).length).toBe(namesBefore);
    // the name was given away: the note counts as found, with no XP (AC9)
    expect(await totalXp(page)).toBe(before);
    await playWithVirtualPiano(page, [await target(page)]);
    // a right name read alone is saved to the profile at once (AC3)
    expect(await totalXp(page)).toBe(before + 1); // the first right name of a run pays 1 XP (ft_0_17.AC13)
    expectNoErrors(errors);
  });

  test('a wrong key slipped together with the right one is a right press (AC8)', async ({ page }) => {
    const errors = await openTrainer(page);
    const before = await totalXp(page);
    const midi = await target(page);
    // stamped at one moment, as a piano sends them: the screen is drawn again between the two, which takes longer than the window
    await page.evaluate((keys) => {
      const at = performance.now();
      for (const key of keys) window.__virtualDevice!.press(key, 80, at);
    }, [wrongKey(midi), midi]);
    expect(await lives(page)).toBe(3);
    expect(await totalXp(page)).toBe(before + 1); // the first right name of a run pays 1 XP (ft_0_17.AC13)
    expect(await target(page)).not.toBe(midi);
    expectNoErrors(errors);
  });

  test('two wrong keys together cost one heart (AC8)', async ({ page }) => {
    const errors = await openTrainer(page);
    const midi = await target(page);
    // stamped at one moment, as a piano sends them: the screen is drawn again between the two, which takes longer than the window
    await page.evaluate((keys) => {
      const at = performance.now();
      for (const key of keys) window.__virtualDevice!.press(key, 80, at);
    }, [wrongKey(midi), midi + 2 <= 96 ? midi + 2 : midi - 2]);
    expect(await lives(page)).toBe(2);
    expectNoErrors(errors);
  });

  test('a new player level reached in the trainer is shown under the hearts: its shield and number (AC12, d312)', async ({ page }) => {
    const errors = await openTrainer(page);
    // one XP short of the player's next level: any right name reaches it
    const next = await page.evaluate(async () => {
      const profiles = window.__game.registry.get('context').profiles as { progress: { level: { level: number; xpIntoLevel: number; xpForLevel: number } }; addTrainerXp(skill: string, xp: number): Promise<unknown> };
      const { level, xpIntoLevel, xpForLevel } = profiles.progress.level;
      await profiles.addTrainerXp('reading', xpForLevel - xpIntoLevel - 1);
      return level + 1;
    });
    await playWithVirtualPiano(page, [await target(page)]);
    await expect.poll(() => sceneTexts(page, 'noteTrainer')).toContain(String(next));
    expectNoErrors(errors);
  });

  test('a key one octave off stands beside the note as its ghost with its name and an 8 (AC2, d312)', async ({ page }) => {
    const errors = await openTrainer(page);
    const midi = await target(page);
    await playWithVirtualPiano(page, [midi + 12 <= 96 ? midi + 12 : midi - 12]);
    const staff = await page.evaluate(() => {
      const view = (window.__game.scene.getScene('noteTrainer') as unknown as { staff: { playedShown: string | null; playedOctaveShown: boolean } }).staff;
      return { name: view.playedShown, octave: view.playedOctaveShown };
    });
    expect(staff.name).toMatch(/^[A-H]#?$/);
    expect(staff.octave).toBe(true);
    expectNoErrors(errors);
  });

  test('three lost lives end the round, and the band loop starts a new one with three lives (AC3)', async ({ page }) => {
    const errors = await openTrainer(page);
    await playWithVirtualPiano(page, [await target(page)]);
    const earned = await totalXp(page);
    for (let i = 0; i < 3; i++) {
      await playWithVirtualPiano(page, [wrongKey(await target(page))]);
    }
    expect(await lives(page)).toBe(0);
    expect(await totalXp(page)).toBe(earned);
    expect(await hearts(page)).toEqual({ lit: 0, total: 3 });
    // the round's result in one objective line until the next round (AC11)
    expect(await sceneTexts(page, 'noteTrainer')).toContain('✓1  +1 XP');
    await clickButton(page, 'noteTrainer', await bandAction(page, 1));
    expect(await lives(page)).toBe(3);
    expect(await sceneTexts(page, 'noteTrainer')).not.toContain('✓1  +1 XP');
    // Again keeps the XP already saved (AC3)
    expect(await totalXp(page)).toBe(earned);
    expectNoErrors(errors);
  });

  test('after the last life a key starts a new round, but not the key that lost it (AC3)', async ({ page }) => {
    const errors = await openTrainer(page);
    for (let i = 0; i < 3; i++) await playWithVirtualPiano(page, [wrongKey(await target(page))]);
    expect(await lives(page)).toBe(0);
    await playWithVirtualPiano(page, [60]);
    expect(await lives(page)).toBe(0);
    await page.waitForTimeout(1100);
    await playWithVirtualPiano(page, [60]);
    expect(await lives(page)).toBe(3);
    expectNoErrors(errors);
  });

  test('ft_0_17.AC14 the trainer starts at the reading level, asking its notes, and the step button cycles the four steps and back, each a new round', async ({ page }) => {
    const errors = await openTrainer(page);
    expect(await stepIndex(page)).toBe(-1);
    // a new player's level 0 asks the first notes, C4 to E4 (AC15)
    expect([60, 62, 64]).toContain(await target(page));
    for (const expected of [0, 1, 2, 3, -1]) {
      await clickButton(page, 'noteTrainer', await bandAction(page, 0));
      expect(await stepIndex(page)).toBe(expected);
      if (expected >= 0) expect(await sceneTexts(page, 'noteTrainer')).toContain(String(expected + 1));
    }
    expectNoErrors(errors);
  });

  test('the letter naming switches between B and H and is saved (AC4)', async ({ page }) => {
    const errors = await openTrainer(page);
    await clickAndRedraw(page, 'noteTrainer', await namingItem(page));
    expect(await sceneTexts(page, 'noteTrainer')).toContain('H');
    const saved = await page.evaluate(() => window.__game.registry.get('context').profiles.noteNaming as string);
    expect(saved).toBe('H');
    expectNoErrors(errors);
  });

  test('core_22.AC28 the strip names the key the next reading level waits for, its numbers move with each answer, and the teacher can switch it off', async ({ page }) => {
    const errors = await openTrainer(page);
    // no answers yet: nothing waits
    const sign = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('noteTrainer') as unknown as { waitShown: { item: string } | null; root: { list: { name: string; text?: string }[] } };
      const texts = scene.root.list.filter((o) => o.name === 'levelWait').map((o) => o.text ?? '').filter((text) => text !== '');
      return scene.waitShown ? [scene.waitShown.item, ...texts] : texts;
    });
    expect(await sign()).toEqual([]);
    // two days of answers: C4, D4 and E4 read in 1.8 s, F4 always right but in 3.2 s
    const seed = (missed: number) => page.evaluate(async (misses) => {
      const { profiles } = window.__game.registry.get('context') as unknown as { profiles: { keepAnswers(a: unknown[], drill: boolean, now: Date): Promise<boolean> } };
      const day = 24 * 3600 * 1000;
      for (const ago of [2, 1]) {
        const answers = [60, 62, 64, 65].flatMap((midi) => Array.from({ length: 10 }, (_, i) => (midi === 65 && i < misses ? { item: `note:${midi}`, firstTry: false } : { item: `note:${midi}`, firstTry: true, latencyMs: midi === 65 ? 3200 : 1800 })));
        await profiles.keepAnswers(answers, false, new Date(Date.now() - ago * day));
      }
    }, missed);
    const again = async () => {
      await page.evaluate(() => { (window.__game.scene.getScene('noteTrainer') as unknown as { scene: { restart(): void } }).scene.restart(); });
      await waitForScene(page, 'noteTrainer');
    };
    await seed(0);
    await again();
    await expect.poll(sign).toEqual(['note:65', '3', '3.2 → 1.8 s']);
    await seed(3);
    await again();
    await expect.poll(sign).toEqual(['note:65', '3', '✓17 → 18/20']);
    // the round's own answers count at once: F4 missed again
    for (let i = 0; i < 40 && (await target(page)) !== 65; i++) await playWithVirtualPiano(page, [await target(page)]);
    expect(await target(page)).toBe(65);
    await playWithVirtualPiano(page, [wrongKey(65)]);
    await expect.poll(sign).not.toEqual(['note:65', '3', '✓17 → 18/20']);
    // answers that raise the level while the trainer is open: the button follows once the record is read again
    const level = () => page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { levelAt: number }).levelAt);
    expect(await level()).toBe(2);
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as unknown as { profiles: { keepAnswers(a: unknown[], drill: boolean): Promise<boolean> } };
      await profiles.keepAnswers([60, 62, 64, 65].flatMap((midi) => Array.from({ length: 120 }, () => ({ item: `note:${midi}`, firstTry: true, latencyMs: 1800 }))), false);
      await (window.__game.scene.getScene('noteTrainer') as unknown as { readBook(): Promise<void> }).readBook();
    });
    await expect.poll(level).toBe(3);
    // a step of content has no level to wait for, and the teacher's switch takes the sign away
    await clickAndRedraw(page, 'noteTrainer', await bandAction(page, 0));
    expect(await sign()).toEqual([]);
    await page.evaluate(() => (window.__game.registry.get('context') as unknown as { profiles: { updateLearnSettings(c: unknown): Promise<unknown> } }).profiles.updateLearnSettings({ waitSign: false }));
    await again();
    await page.waitForTimeout(300);
    expect(await sign()).toEqual([]);
    expectNoErrors(errors);
  });
});
