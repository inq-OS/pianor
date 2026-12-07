// Covers ft_1_29.AC2, ft_1_29.AC6, ft_1_29.AC10, ft_1_29.AC11.
// The stand's panel opens chord from its name (ft_1_29 slice B): the chord's name stands large, the student plays it in any
// inversion and octave with all its notes held together, and a key outside the chord costs a heart and is named.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openFromStand, openGame, profileButton, sceneButton, sceneTexts, totalXp, waitForScene } from './helpers';

const SCENE = 'chordTrainer';
type View = { round: { target(): { name: string; pitchClasses: number[] }; state(): { lives: number; xp: number; solved: number; over: boolean } } };
const target = (page: Page) => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as View).round.target(), SCENE);
const state = (page: Page) => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as View).round.state(), SCENE);
/** Keys down together on the virtual EZ-220, then all let go. */
const holdTogether = (page: Page, keys: number[]) => page.evaluate((notes) => {
  for (const midi of notes) window.__virtualDevice!.press(midi, 80);
  for (const midi of notes) window.__virtualDevice!.release(midi);
}, keys);

/** The label of the step button (found by its tooltip). */
const stepLabel = (page: Page) => page.evaluate((key) => (window.__game.scene.getScene(key).buttons as { options: { label: string; tooltip?: string } }[])
  .find((b) => b.options.tooltip === 'Step: which chords come')?.options.label, SCENE);

const openTrainer = async (page: Page) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
  await waitForScene(page, 'profile');
  await openFromStand(page, 'Chord from its name');
  await waitForScene(page, SCENE);
  return errors;
};

test.describe('chord from its name (ft_1_29)', () => {
  test('ft_1_29.AC2 the chord shown large, played in an inversion, counts and earns XP; a note outside it costs a heart and is named', async ({ page }) => {
    const errors = await openTrainer(page);
    const first = await target(page);
    expect(await sceneTexts(page, SCENE)).toContain(first.name);
    const before = await totalXp(page);
    // the first inversion an octave up: the third at the bottom
    const [root, ...rest] = first.pitchClasses;
    await holdTogether(page, [...rest.map((pc) => 60 + pc), 72 + root!]);
    await expect.poll(() => state(page)).toMatchObject({ solved: 1, lives: 3 });
    await expect.poll(() => totalXp(page)).toBe(before + 1); // a new triad on white keys: 1 XP (ft_1_29.AC10)
    const second = await target(page);
    const outside = [61, 63, 66, 68, 70].find((k) => !second.pitchClasses.includes(k % 12))!;
    await holdTogether(page, [outside]);
    await expect.poll(() => state(page)).toMatchObject({ lives: 2, solved: 1 });
    // d312: the key played, crossed
    expect(await page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { notInShown: string | null }).notInShown, SCENE)).toMatch(/✗$/); // a chip by the chord's name
    // two more wrong keys end the round: one line says how many chords were played and the XP
    await holdTogether(page, [outside]);
    await holdTogether(page, [outside]);
    await expect.poll(() => state(page)).toMatchObject({ lives: 0, over: true });
    expect(await sceneTexts(page, SCENE)).toContain('1  +1 XP');
    // the step button names the step and goes on to the next one, a new round
    expect(await stepLabel(page)).toBe('White triads');
    await clickButton(page, SCENE, await sceneButton(page, SCENE, 'Step: which chords come'));
    await expect.poll(() => state(page)).toMatchObject({ lives: 3, solved: 0 });
    await expect.poll(() => stepLabel(page)).toBe('All triads');
    expectNoErrors(errors);
  });

  test('ft_1_29.AC2 a common tone kept down from the last chord counts for the next one', async ({ page }) => {
    const errors = await openTrainer(page);
    const first = await target(page);
    const firstKeys = first.pitchClasses.map((pc) => 60 + pc);
    await page.evaluate((notes) => { for (const midi of notes) window.__virtualDevice!.press(midi, 80); }, firstKeys);
    await expect.poll(() => state(page)).toMatchObject({ solved: 1 });
    const second = await target(page);
    // keep the keys the two chords share, let the others go, and press only the new chord's other notes
    const kept = firstKeys.filter((k) => second.pitchClasses.includes(k % 12));
    await page.evaluate((notes) => { for (const midi of notes) window.__virtualDevice!.release(midi); }, firstKeys.filter((k) => !kept.includes(k)));
    const missing = second.pitchClasses.filter((pc) => !kept.some((k) => k % 12 === pc)).map((pc) => 72 + pc);
    await holdTogether(page, missing);
    await expect.poll(() => state(page)).toMatchObject({ solved: 2, lives: 3 });
    expectNoErrors(errors);
  });

  test('ft_1_29.AC6 the step with a note on the staff draws it under the chord\'s name, and the chord counts only once that key itself is held', async ({ page }) => {
    const errors = await openTrainer(page);
    // White triads, All triads, then Triads with a note
    await clickButton(page, SCENE, await sceneButton(page, SCENE, 'Step: which chords come'));
    await clickButton(page, SCENE, await sceneButton(page, SCENE, 'Step: which chords come'));
    await expect.poll(() => stepLabel(page)).toBe('Triads with a note');
    const shown = () => page.evaluate((key) => {
      const scene = window.__game.scene.getScene(key) as unknown as { round: { staffNote(): { midi: number } | null }; staff: { layout: { notes: { midi?: number }[] } } | null };
      return { note: scene.round.staffNote()?.midi ?? null, drawn: scene.staff !== null };
    }, SCENE);
    const { note, drawn } = await shown();
    expect(drawn).toBe(true);
    expect(note).not.toBeNull();
    const chord = await target(page);
    // every note of the chord, but the staff's own key an octave too low: not yet
    await holdTogether(page, [...chord.pitchClasses.filter((pc) => pc !== note! % 12).map((pc) => 48 + pc), note! - 12]);
    expect(await state(page)).toMatchObject({ solved: 0, lives: 3 });
    await holdTogether(page, [...chord.pitchClasses.filter((pc) => pc !== note! % 12).map((pc) => 48 + pc), note!]);
    await expect.poll(() => state(page)).toMatchObject({ solved: 1, lives: 3 });
    expectNoErrors(errors);
  });

  test('ft_1_29.AC11 a progression step asks two chords, shows the time the change may take as a bar, and pays a bonus for a quick change', async ({ page }) => {
    const errors = await openTrainer(page);
    // White triads, All triads, Triads with a note, Sevenths, then Two chords, slow
    for (let i = 0; i < 4; i++) await clickButton(page, SCENE, await sceneButton(page, SCENE, 'Step: which chords come'));
    await expect.poll(() => stepLabel(page)).toBe('Two chords, slow');
    const pair = () => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { round: { pair(): { first: { name: string; pitchClasses: number[] }; second: { name: string; pitchClasses: number[] }; phase: number } | null } }).round.pair(), SCENE);
    const bar = () => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { timerBar: { state: string; fraction: number } | null }).timerBar, SCENE);
    const first = (await pair())!;
    expect(first.phase).toBe(0);
    expect(await bar()).toEqual({ state: 'idle', fraction: 0 }); // the empty track: the time a change may take
    const texts = await sceneTexts(page, SCENE);
    expect(texts).toContain(first.first.name);
    expect(texts).toContain(first.second.name);
    const before = await totalXp(page);
    await holdTogether(page, first.first.pitchClasses.map((pc) => 60 + pc));
    await expect.poll(async () => (await pair())?.phase).toBe(1);
    // the bar runs from the first chord being complete
    await expect.poll(async () => (await bar())?.state).toBe('running');
    await holdTogether(page, first.second.pitchClasses.map((pc) => 60 + pc));
    await expect.poll(() => state(page)).toMatchObject({ solved: 2, lives: 3 });
    // two new white triads, 1 XP each, and 1 XP for a change inside 4 s
    await expect.poll(() => totalXp(page)).toBe(before + 3);
    expect(await bar()).toMatchObject({ state: 'in' }); // the bar stays at the time the change took, gold
    expect((await bar())!.fraction).toBeGreaterThan(0);
    expect((await bar())!.fraction).toBeLessThan(1);
    expect((await pair())!.phase).toBe(0);
    expectNoErrors(errors);
  });
});
