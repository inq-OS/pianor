// Covers ft_1_72.AC7, ft_1_72.AC8, ft_1_72.AC10.
// Transposing from the stand: a tune over the same tune within reach, the missing notes played there.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, expectNoErrors, openFromStand, openGame, playWithVirtualPiano, sceneButton, sceneTexts, waitForScene } from './helpers';

const SCENE = 'transpose';
const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

type View = {
  phase: string; put: number; missed: Set<number>; sounds: string; step: { id: string };
  round: { piece: string; asked: number[]; home: { semitones: number }; written: { notes: { midi: number }[] }; moved: { notes: { midi: number }[] } };
  listenAlong: { isPlaying: boolean } | null;
  ended: { row: number; xp: number } | null;
  children: { getByName(name: string): { list: { name: string }[] } | null };
};
const snap = (page: Page) => page.evaluate((key) => {
  const v = window.__game.scene.getScene(key) as unknown as View;
  return {
    phase: v.phase, put: v.put, missed: [...v.missed], step: v.step.id, piece: v.round.piece, playing: v.listenAlong?.isPlaying === true ? v.sounds : null, ended: v.ended,
    asked: v.round.asked.map((i) => v.round.moved.notes[i]!.midi), old: v.round.asked.map((i) => v.round.written.notes[i]!.midi),
    marks: v.children.getByName('roundMarks')?.list.map((o) => o.name).filter((n) => /^(gap|roundMark|movedBy)/.test(n)) ?? [],
  };
}, SCENE);
const kept = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.transposeProgress);

/** The room of a new player, and the transposing trainer from the stand's panel; `progress` kept before it opens. */
const openTranspose = async (page: Page, progress?: unknown) => {
  const errors = await openGame(page, '?device=virtual', 'en');
  await waitForScene(page, 'menu');
  if (progress) await page.evaluate((p) => window.__game.registry.get('context').profiles.saveTranspose(p), progress);
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('profile'); });
  await waitForScene(page, 'profile');
  await openFromStand(page, 'Transpose: move the tune');
  await waitForScene(page, SCENE);
  return errors;
};

test.describe('Transposing (ft_1_72)', () => {
  test('ft_1_72.AC7 ft_1_72.AC8 ft_1_72.AC10 one note missing: a wrong key shows what it missed and writes nothing, the right one writes its note, the moved line sounds and the round is counted', async ({ page }) => {
    const errors = await openTranspose(page);
    // the tune as it is written sounds first
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('asked');
    const round = await snap(page);
    expect(round).toMatchObject({ step: 'note', phase: 'play', put: 0, marks: ['movedBy', 'gap:0'] });
    expect(round.asked).toHaveLength(1);
    await shot(page, '1-start');
    // a key played along with the tune is no wrong answer: it ends the listening, and the student's turn shows
    await playWithVirtualPiano(page, [round.old[0]!]);
    await expect.poll(() => snap(page).then((s) => [s.missed.length, s.playing, s.marks])).toEqual([0, null, ['movedBy', 'gap:0:next', 'roundMark:ask']]);
    // the old place: the note was read and not moved
    await playWithVirtualPiano(page, [round.old[0]!]);
    await expect.poll(() => snap(page).then((s) => [s.missed.length, s.put, s.playing])).toEqual([1, 0, null]);
    expect((await snap(page)).marks).toEqual(['movedBy', 'gap:0:next', 'roundMark:old-place']);
    await shot(page, '2-old-place');
    await playWithVirtualPiano(page, [round.asked[0]!]);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('over');
    expect((await snap(page)).marks).toEqual(['movedBy', 'roundMark:tick']);
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('whole');
    await shot(page, '3-sung');
    // found at the second key: played and paid, not counted
    expect(await kept(page)).toMatchObject({ cleared: [], row: 0, rounds: 1 });
    // a key does not cut the tune off; after it any key brings the next one, on another tune or other bars; right at the first key it counts
    await playWithVirtualPiano(page, [60]);
    expect(await snap(page)).toMatchObject({ phase: 'over', playing: 'whole' });
    await expect.poll(() => snap(page).then((s) => s.playing), { timeout: 30_000 }).toBeNull();
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    await playWithVirtualPiano(page, (await snap(page)).asked);
    await expect.poll(() => snap(page).then((s) => s.ended?.row)).toBe(1);
    expect(await kept(page)).toMatchObject({ cleared: [], row: 1, rounds: 2 });
    expect(await sceneTexts(page, SCENE)).toContain('1/5');
    await shot(page, '4-counted');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profile');
    // ft_1_72.AC10: the teacher switched it off for the player, and the stand no longer has it
    await page.evaluate(() => window.__game.registry.get('context').profiles.updateLearnSettings({ transpose: false }));
    await expect(async () => {
      if ((await sceneButton(page, 'profile', 'First sight')) < 0) await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Exercises'));
      expect(await sceneButton(page, 'profile', 'First sight')).toBeGreaterThanOrEqual(0);
    }).toPass();
    expect(await sceneButton(page, 'profile', 'Transpose: move the tune')).toBe(-1);
    expectNoErrors(errors);
  });

  test('ft_1_72.AC7 ft_1_72.AC8 the whole line but its first note, in a key with a sharp or flat found by ear: the third counted round in a row clears the step', async ({ page }) => {
    const errors = await openTranspose(page, { cleared: ['note', 'bar', 'line', 'sign'], row: 2, rowOf: 'ear', rounds: 12 });
    const round = await snap(page);
    expect(round.step).toBe('ear');
    expect(round.asked.length).toBeGreaterThan(3);
    const half = Math.ceil(round.asked.length / 2);
    await playWithVirtualPiano(page, round.asked.slice(0, half));
    await expect.poll(() => snap(page).then((s) => s.put)).toBe(half);
    await shot(page, '5-ear-half');
    await playWithVirtualPiano(page, round.asked.slice(half));
    await expect.poll(() => snap(page).then((s) => s.ended?.row)).toBe(3);
    expect((await kept(page)).cleared).toContain('ear');
    await shot(page, '6-ear-done');
    expectNoErrors(errors);
  });
});
