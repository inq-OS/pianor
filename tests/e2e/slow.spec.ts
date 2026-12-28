// Covers ft_1_96.AC5 (and AC3 on the screen).
// A slow pace from the stand: a known tune begins slowly and runs away, and the student holds it at its first pace.
import { type Page } from '@playwright/test';
import { NOTE_COLOURS } from '../../src/core/layout/noteColours';
import { expect, test } from './fixtures';
import { clickToolbar, expectNoErrors, openFromStand, openGame, playAtPace, playWithVirtualPiano, roundsKept, sceneTexts, waitForScene } from './helpers';

const SCENE = 'slow';
const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

type Note = { midi: number; tick: number };
type View = {
  phase: string; sounds: string; step: { id: string };
  round: { tune: { notes: Note[]; tempoMap: { bpm: number }[] } };
  run: { notes: { side: string; tick: number }[]; off: number; counts: boolean };
  listenAlong: { isPlaying: boolean } | null;
  ended: { row: number; xp: number } | null;
  children: { getByName(name: string): { list: { name: string }[] } | null };
};
const snap = (page: Page) => page.evaluate((key) => {
  const v = window.__game.scene.getScene(key) as unknown as View;
  return {
    phase: v.phase, step: v.step.id, playing: v.listenAlong?.isPlaying === true ? v.sounds : null, ended: v.ended, off: v.run.off, earlyTick: v.run.notes.find((n) => n.side === 'early')?.tick, sides: v.run.notes.map((n) => n.side),
    quarterMs: v.round.tune.tempoMap.map((m) => 60_000 / m.bpm), notes: v.round.tune.notes.map(({ midi, tick }) => ({ midi, tick })),
    marks: v.children.getByName('roundMarks')?.list.map((o) => o.name).filter((n) => /^(gap|roundMark)/.test(n)) ?? [],
  };
}, SCENE);
const kept = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.slowProgress);

/** The room of a new player, and the trainer from the stand's panel; `progress` kept before it opens. */
const openSlow = async (page: Page, progress?: unknown) => {
  const errors = await openGame(page, '?device=virtual', 'en');
  await waitForScene(page, 'menu');
  if (progress) await page.evaluate((p) => window.__game.registry.get('context').profiles.saveSlow(p), progress);
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('profile'); });
  await waitForScene(page, 'profile');
  await openFromStand(page, 'A slow pace: hold the tune back');
  await waitForScene(page, SCENE);
  return errors;
};

test.describe('A slow pace (ft_1_96)', () => {
  test('ft_1_96.AC5 the tune begins slowly and runs away; held at its first pace every dot is in its place, the round counts, and the tune sounds slow', async ({ page }) => {
    const errors = await openSlow(page);
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('asked');
    const round = await snap(page);
    expect(round).toMatchObject({ step: 'beats', phase: 'play', marks: [] });
    expect(await sceneTexts(page, SCENE)).toContain('1/6');
    await shot(page, '1-runs');
    // the tune ran away; its slow pace is shown on the lane until the student begins
    await expect.poll(() => snap(page).then((s) => s.playing), { timeout: 40_000 }).toBeNull();
    await expect.poll(() => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { session: { staffView: { laneShown(): { lifted: number } } } }).session.staffView.laneShown().lifted, SCENE)).toBeGreaterThan(0);
    await playAtPace(page, round.notes, round.quarterMs[0]!);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('over');
    const over = await snap(page);
    expect(over).toMatchObject({ off: 0, ended: { row: 1 }, marks: ['roundMark:tick'] });
    expect(new Set(over.sides)).toEqual(new Set(['even']));
    expect(await kept(page)).toMatchObject({ cleared: [], row: 1, rounds: 1 });
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('whole');
    await shot(page, '2-held');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });

  test('ft_1_96.AC3 ft_1_96.AC5 played evenly but too fast its notes are shown early and the round does not count', async ({ page }) => {
    const errors = await openSlow(page, { cleared: [], row: 2, rowOf: 'beats', rounds: 2 });
    const { notes, quarterMs } = await snap(page);
    await playAtPace(page, notes, quarterMs[0]! / 2);
    await expect.poll(() => snap(page).then((s) => [s.phase, s.ended?.row])).toEqual(['over', 0]);
    const over = await snap(page);
    expect(over.sides).toContain('early');
    expect(over.sides).not.toContain('late');
    expect(over.marks).toEqual([]);
    expect(await kept(page)).toMatchObject({ cleared: [], row: 0, rounds: 3 });
    const early = notes.findIndex((n) => n.tick === over.earlyTick);
    expect(await page.evaluate(([key, i]) => (window.__game.scene.getScene(key) as unknown as { session: { staffView: { noteColourOf(i: number): number } } }).session.staffView.noteColourOf(i), [SCENE, early] as const)).not.toBe(NOTE_COLOURS.standard.right);
    expect((await roundsKept(page))[0]).toMatchObject({ kind: 'slow', step: 'beats', counted: false });
    await shot(page, '3-hurried');
    // any key brings the next one once the slow tune was heard
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('whole');
    await expect.poll(() => snap(page).then((s) => s.playing), { timeout: 40_000 }).toBeNull();
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    expectNoErrors(errors);
  });

  test('ft_1_96.AC5 the last step writes rit. where the tune settles, and it is heard so first', async ({ page }) => {
    const errors = await openSlow(page, { cleared: ['beats', 'waits', 'alone', 'slower', 'hands'], row: 0, rounds: 15 });
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('asked');
    const { step, quarterMs } = await snap(page);
    expect(step).toBe('settle');
    expect(quarterMs.at(-1)!).toBeGreaterThan(1.5 * quarterMs[0]!);
    expect(await page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as View).children.getByName('roundMarks')?.list.filter((o) => o.name === 'settle').length, SCENE)).toBe(1);
    await shot(page, '4-settles');
    expectNoErrors(errors);
  });
});
