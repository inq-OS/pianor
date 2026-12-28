// Covers ft_1_60.AC6, ft_1_60.AC14.
// The stand's panel opens the touch trainer (ft_1_60 slice 1): a five-finger line marked portato, played on the virtual
// keyboard at the student's own pace; each note's hold is judged against the time to the next note and shown as a bar
// over it; the round ends when the last key is up, with its count and XP. The toolbar switches the touch and the hand.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openFromStand, openGame, playWithVirtualPiano, profileButton, sceneButton, sceneTexts, setShortPiano, totalXp, waitForScene } from './helpers';

const SCENE = 'touchTrainer';
type View = {
  round: { state(): { done: boolean; right: number; judged: number; xp: number }; chart: { notes: { midi: number; dur: number }[]; ppq: number; slurs?: unknown[] } };
  staff: { noteColourOf(note: number): number | null };
  choice: { touch: string; hand: string };
  marksShown: { held: number | null; verdict: string | null; target: number | null; live: number | null }[];
};
const view = <T>(page: Page, read: (v: View) => T) => page.evaluate(([key, fn]) => (0, eval)(fn)(window.__game.scene.getScene(key)), [SCENE, read.toString()] as const) as Promise<T>;

const openTrainer = async (page: Page) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
  await waitForScene(page, 'profile');
  await openFromStand(page, 'Touch: portato, staccato, legato');
  await waitForScene(page, SCENE);
  return errors;
};

/** Play the line on the virtual keyboard: a press every `slotMs`, each key held `share` of its slot (the last note two beats). Each key says when it was meant, so a late timer does not change it. */
const playLine = (page: Page, share: number, slotMs: number) =>
  page.evaluate(async ([key, share, slotMs]) => {
    const scene = window.__game.scene.getScene(key) as unknown as View;
    const { notes, ppq } = scene.round.chart;
    const until = (at: number) => new Promise((r) => setTimeout(r, at - performance.now()));
    let at = performance.now();
    for (const note of notes) {
      const hold = share * slotMs * (note.dur / ppq);
      window.__virtualDevice!.press(note.midi, 64, at);
      await until(at + hold);
      window.__virtualDevice!.release(note.midi, at + hold);
      // the last note is held past its slot
      await until(at += Math.max(hold, slotMs));
    }
  }, [SCENE, share, slotMs] as const);

test.describe('touch trainer (ft_1_60)', () => {
  test('ft_1_60.AC6 a portato line is judged note by note, shows a bar over each note, and pays once when the last key is up', async ({ page }) => {
    const errors = await openTrainer(page);
    expect(await view(page, (v) => v.choice)).toEqual({ touch: 'portato', hand: 'RH' });
    expect(await view(page, (v) => v.round.chart.notes.map((n) => n.midi))).toEqual([60, 62, 64, 65, 67, 65, 64, 62, 60]);
    // before a key, every note has its empty bar with the band to aim at
    expect((await view(page, (v) => v.marksShown)).map((m) => m.held)).toEqual(Array(9).fill(null));
    const before = await totalXp(page);
    // held about seven tenths of each slot, a clear gap between the notes: portato
    await playLine(page, 0.7, 500);
    await expect.poll(() => view(page, (v) => v.round.state())).toMatchObject({ done: true, judged: 9 });
    const state = await view(page, (v) => v.round.state());
    expect(state.right).toBeGreaterThanOrEqual(8);
    const marks = await view(page, (v) => v.marksShown);
    expect(marks).toHaveLength(9);
    expect(marks.filter((m) => m.verdict === 'right').length).toBe(state.right);
    if (process.env.TOUCH_SHOTS) await page.screenshot({ path: `${process.env.TOUCH_SHOTS}/portato.png` });
    await expect.poll(() => totalXp(page)).toBe(before + state.xp);
    await expect.poll(() => sceneTexts(page, SCENE)).toContain(`✓${state.right}/9  +${state.xp} XP`);
    expectNoErrors(errors);
  });

  test('ft_1_60.AC6 the same line played legato, each key let go after the next goes down, is long for portato: nothing paid', async ({ page }) => {
    const errors = await openTrainer(page);
    await page.evaluate(async (key) => {
      const { notes } = (window.__game.scene.getScene(key) as unknown as View).round.chart;
      const until = (at: number) => new Promise((r) => setTimeout(r, at - performance.now()));
      let at = performance.now();
      for (const [i, note] of notes.entries()) {
        window.__virtualDevice!.press(note.midi, 64, at);
        if (i > 0) window.__virtualDevice!.release(notes[i - 1]!.midi, at);
        await until(at += 400);
      }
      // the last note (two beats) is held four
      await until(at += 1200);
      window.__virtualDevice!.release(notes.at(-1)!.midi, at);
    }, SCENE);
    await expect.poll(() => view(page, (v) => v.round.state())).toMatchObject({ done: true, right: 0 });
    expect((await view(page, (v) => v.marksShown)).every((m) => m.verdict === 'long')).toBe(true);
    // each note takes its bar's colour, blue for held too long, over the green of a right key
    expect(await view(page, (v) => v.round.chart.notes.map((_, i) => v.staff.noteColourOf(i)))).toEqual(Array(9).fill(0x2b6cff));
    expectNoErrors(errors);
  });

  test('ft_1_60.AC6 the toolbar switches the touch (portato, staccato, legato) and the hand', async ({ page }) => {
    const errors = await openTrainer(page);
    await clickButton(page, SCENE, await sceneButton(page, SCENE, 'Touch: portato, staccato or legato'));
    await expect.poll(() => view(page, (v) => v.choice.touch)).toBe('staccato');
    expect(await view(page, (v) => v.round.chart.slurs)).toBeUndefined();
    await clickButton(page, SCENE, await sceneButton(page, SCENE, 'Touch: portato, staccato or legato'));
    await expect.poll(() => view(page, (v) => v.choice.touch)).toBe('legato');
    await clickButton(page, SCENE, await sceneButton(page, SCENE, 'Which hand plays: right or left'));
    await expect.poll(() => view(page, (v) => v.round.chart.notes[0]!.midi)).toBe(48);
    expectNoErrors(errors);
  });

  test('ft_1_60.AC14 a held key fills its bar live at the round\'s pace, with a tick where to let go; the toolbar switches the helper off', async ({ page }) => {
    const errors = await openTrainer(page);
    expect((await view(page, (v) => v.marksShown)).every((m) => m.target !== null && m.target > 0.55 && m.target < 0.88)).toBe(true);
    // two notes give the pace; the third is held down
    await page.evaluate(async (key) => {
      const { notes } = (window.__game.scene.getScene(key) as unknown as View).round.chart;
      const until = (at: number) => new Promise((r) => setTimeout(r, at - performance.now()));
      let at = performance.now();
      for (const note of notes.slice(0, 2)) {
        window.__virtualDevice!.press(note.midi, 64, at);
        await until(at + 350);
        window.__virtualDevice!.release(note.midi, at + 350);
        await until(at += 500);
      }
      window.__virtualDevice!.press(notes[2]!.midi, 64, at);
    }, SCENE);
    await expect.poll(() => view(page, (v) => v.marksShown[2]!.live ?? 0)).toBeGreaterThan(0.2);
    const first = await view(page, (v) => v.marksShown[2]!.live!);
    await expect.poll(() => view(page, (v) => v.marksShown[2]!.live ?? 0)).toBeGreaterThan(first);
    await page.evaluate((key) => window.__virtualDevice!.release((window.__game.scene.getScene(key) as unknown as View).round.chart.notes[2]!.midi), SCENE);
    await expect.poll(() => view(page, (v) => v.marksShown[2]!.live)).toBeNull();
    await clickButton(page, SCENE, await sceneButton(page, SCENE, 'Fill the bar while the key is held, with a tick where to let go'));
    await expect.poll(() => view(page, (v) => v.marksShown.every((m) => m.target === null && m.live === null))).toBe(true);
    expectNoErrors(errors);
  });
});

test.describe('another piano at the touch trainer (ft_1_89)', () => {
  const signs = (page: Page) => page.evaluate((key) => {
    const { staff } = window.__game.scene.getScene(key) as unknown as { staff: { standInsShown: number; pianoShiftShown: number } };
    return { marked: staff.standInsShown, shift: staff.pianoShiftShown };
  }, SCENE);
  const judged = (page: Page) => view(page, (v) => (v.round as unknown as { play(): { stepIndex: number } }).play().stepIndex);

  test('ft_1_89.AC12 on a short piano the notes it lacks are marked and played on their stand-in keys', async ({ page }) => {
    const errors = await openTrainer(page);
    await setShortPiano(page, 65, 89);
    await page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { redraw(): void }).redraw(), SCENE);
    const notes = await view(page, (v) => v.round.chart.notes.map((n) => n.midi));
    const key = (midi: number) => (midi < 65 ? midi + 12 : midi);
    expect((await signs(page)).marked).toBe(notes.filter((midi) => midi < 65).length);
    for (const [i, midi] of notes.slice(0, 4).entries()) {
      await playWithVirtualPiano(page, [key(midi)]);
      await expect.poll(() => judged(page)).toBe(i + 1);
    }
    // a key that stands in for nothing asked is a wrong key
    await playWithVirtualPiano(page, [71]);
    expect(await judged(page)).toBe(4);
    expectNoErrors(errors);
  });

  test('ft_1_89.AC11 a piano left on Transpose is noticed here too, and forgotten when the keys come right', async ({ page }) => {
    const errors = await openTrainer(page);
    const notes = await view(page, (v) => v.round.chart.notes.map((n) => n.midi));
    for (const midi of notes.slice(0, 5)) {
      expect((await signs(page)).shift).toBe(0);
      await playWithVirtualPiano(page, [midi + 2, midi]);
    }
    expect((await signs(page)).shift).toBe(2);
    await playWithVirtualPiano(page, notes.slice(5, 8));
    expect((await signs(page)).shift).toBe(0);
    expectNoErrors(errors);
  });
});
