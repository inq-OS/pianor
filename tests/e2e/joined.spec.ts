// Covers ft_1_91.AC5 (and AC3 on the screen).
// Joining notes from the stand: a known tune sounds chopped, and the student holds each note as its slur or dot asks.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickToolbar, expectNoErrors, openFromStand, openGame, playWithVirtualPiano, roundsKept, sceneTexts, waitForScene } from './helpers';

const SCENE = 'joined', NAME = 'Joined and short notes: hold each as written';
const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

type Note = { midi: number; tick: number; dur: number };
type View = {
  phase: string; sounds: string; step: { id: string };
  round: { tune: { notes: Note[] }; asked: (string | null)[] };
  run: { of: number; right: number; off: number; counts: boolean };
  listenAlong: { isPlaying: boolean } | null;
  ended: { row: number; xp: number } | null;
  children: { getByName(name: string): { list: { name: string }[] } | null };
};
const snap = (page: Page) => page.evaluate((key) => {
  const v = window.__game.scene.getScene(key) as unknown as View;
  return {
    phase: v.phase, step: v.step.id, playing: v.listenAlong?.isPlaying === true ? v.sounds : null, row: v.ended?.row, run: { ...v.run }, asked: [...v.round.asked],
    notes: v.round.tune.notes.map(({ midi, tick, dur }) => ({ midi, tick, dur })),
    marks: v.children.getByName('roundMarks')?.list.map((o) => o.name).filter((n) => /^(gap|roundMark)/.test(n)) ?? [],
  };
}, SCENE);
const kept = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.joinedProgress);

/** Each note at 400 ms a quarter, its key held for `share` of its length. */
const playHeld = (page: Page, notes: readonly Note[], share: (i: number) => number) => page.evaluate((keys) => new Promise<void>((done) => {
  const { keyboard, audio } = window.__game.registry.get('context') as unknown as { keyboard: { notes: { emit(e: object): void } }; audio: { clock: { nowMs(): number } } };
  const from = audio.clock.nowMs(), left = [...keys].sort((a, b) => a.ms - b.ms);
  const step = () => {
    while (left.length > 0 && from + left[0]!.ms <= audio.clock.nowMs()) {
      const { kind, midi, ms } = left.shift()!;
      keyboard.notes.emit({ kind, midi, velocity: kind === 'on' ? 80 : 0, timeMs: from + ms, source: 'midi' });
    }
    if (left.length === 0) done();
    else setTimeout(step, 5);
  };
  step();
}), notes.flatMap(({ midi, tick, dur }, i) => [{ kind: 'on', midi, ms: (tick * 400) / 480 }, { kind: 'off', midi, ms: ((tick + dur * share(i)) * 400) / 480 }]));
/** Held as the marks ask: a joined note a little into the next, a short one for less than half its time. */
const asWritten = (asked: readonly (string | null)[]) => (i: number) => (asked[i] === 'staccato' ? 0.4 : asked[i] === 'legato' ? 1.05 : 0.9);

/** The room of a new player, and the trainer from the stand's panel; `progress` kept before it opens. */
const openJoined = async (page: Page, progress?: unknown) => {
  const errors = await openGame(page, '?device=virtual', 'en');
  await waitForScene(page, 'menu');
  if (progress) await page.evaluate((p) => window.__game.registry.get('context').profiles.saveJoined(p), progress);
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('profile'); });
  await waitForScene(page, 'profile');
  await openFromStand(page, NAME);
  await waitForScene(page, SCENE);
  return errors;
};

test.describe('Joining notes (ft_1_91)', () => {
  test('ft_1_91.AC5 the tune sounds chopped first; played with its notes joined the round counts, and the tune sounds as written', async ({ page }) => {
    const errors = await openJoined(page);
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('asked');
    const { step, notes, asked, marks } = await snap(page);
    expect([step, marks]).toEqual(['neighbours', []]);
    expect(await sceneTexts(page, SCENE)).toContain('1/6');
    // what is heard is seen: the bars of the notes heard so far are filled a little
    await expect.poll(() => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { heardHolds: Map<number, number> }).heardHolds.size, SCENE)).toBeGreaterThan(3);
    await shot(page, '1-chopped');
    // the first right key ends the listening and begins the tune
    await playHeld(page, notes.slice(0, 4), asWritten(asked));
    expect(await snap(page)).toMatchObject({ playing: null, run: { off: 0 } });
    await shot(page, '2-going');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profile');
    await openFromStand(page, NAME);
    await waitForScene(page, SCENE);
    const round = await snap(page);
    await playHeld(page, round.notes, asWritten(round.asked));
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('over');
    expect(await snap(page)).toMatchObject({ run: { off: 0, counts: true }, row: 1, marks: ['roundMark:tick'] });
    expect(await kept(page)).toMatchObject({ cleared: [], row: 1, rounds: 1 });
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('whole');
    await shot(page, '3-joined');
    expectNoErrors(errors);
  });

  test('ft_1_91.AC3 ft_1_91.AC5 played as chopped as it sounded it does not count, and the row starts again', async ({ page }) => {
    const errors = await openJoined(page, { cleared: [], row: 2, rowOf: 'neighbours', rounds: 2 });
    const { notes } = await snap(page);
    await playHeld(page, notes, () => 0.3);
    await expect.poll(() => snap(page).then((s) => [s.phase, s.row])).toEqual(['over', 0]);
    const { marks, run } = await snap(page);
    expect([marks, run.right]).toEqual([[], 0]);
    expect(await kept(page)).toMatchObject({ cleared: [], row: 0, rounds: 3 });
    expect(await roundsKept(page)).toEqual([{ kind: 'joined', step: 'neighbours', of: run.of, right: 0, wrong: 0, counted: false }]);
    await shot(page, '4-chopped-over');
    // any key brings the next one once the tune was heard
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('whole');
    await expect.poll(() => snap(page).then((s) => s.playing), { timeout: 40_000 }).toBeNull();
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    expectNoErrors(errors);
  });

  for (const [at, cleared, id] of [[5, ['neighbours', 'leaps'], 'halves'], [6, ['neighbours', 'leaps', 'halves'], 'pairs'], [7, ['neighbours', 'leaps', 'halves', 'pairs', 'hands'], 'apart']] as const) {
    test(`ft_1_91.AC5 joined and short notes side by side clear the step ${id} with a third counted round`, async ({ page }) => {
      const errors = await openJoined(page, { cleared, row: 2, rowOf: id, rounds: 9 });
      const { step, notes, asked } = await snap(page);
      expect([step, asked.includes('legato'), asked.includes('staccato')]).toEqual([id, true, true]);
      await playHeld(page, notes, asWritten(asked));
      await expect.poll(() => snap(page).then((s) => [s.phase, s.row])).toEqual(['over', 3]);
      expect((await kept(page)).cleared).toContain(id);
      await shot(page, `${at}-${id}`);
      expectNoErrors(errors);
    });
  }
});
