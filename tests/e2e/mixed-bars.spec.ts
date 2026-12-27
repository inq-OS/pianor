// Covers ft_1_68.AC9, ft_1_68.AC10.
// The Mend quest's mixed-up bars: four bars sound as written and lie in another order, the student plays them back into their places and then plays the phrase.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, expectNoErrors, openGame, playWithVirtualPiano, profileButton, reachButton, sceneTexts, waitForScene } from './helpers';

const SCENE = 'mixedBars';
const PIECE = process.env.MEND_PIECE ?? 'twinkle-twinkle';
const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

type View = {
  phase: string; open: boolean; placed: number; played: Set<number>; missed: Set<number>; again: boolean;
  round: { step: string; lies: number[]; parts: { from: number; to: number }[]; written: { notes: { tick: number; midi: number }[] } };
  listenAlong: { isPlaying: boolean; notes: { midi: number }[] } | null;
  ended: { row: number; won: boolean } | null;
  session: { staffView: { cursors: Set<number> } | null } | null;
  children: { getByName(name: string): { list: { name: string }[] } | null };
};
/** The round on screen, read in one go: what lies loose, the marks over the staff, and each part's keys in the order they sound. */
const snap = (page: Page) => page.evaluate((key) => {
  const v = window.__game.scene.getScene(key) as unknown as View, { round } = v, { notes } = round.written;
  return {
    phase: v.phase, step: round.step, open: v.open, placed: v.placed, played: v.played.size, missed: [...v.missed], playing: v.listenAlong?.isPlaying ?? false, lies: round.lies, ended: v.ended,
    sounded: (v.listenAlong?.notes ?? []).map((n) => n.midi), written: notes.map((n) => n.midi),
    parts: round.parts.map((p) => notes.filter((n) => n.tick >= p.from && n.tick < p.to).map((n) => n.midi)),
    cursor: [...(v.session?.staffView?.cursors ?? [])],
    marks: v.children.getByName('questMarks')?.list.map((o) => o.name).filter((n) => /^(partMark|mendMark)/.test(n)) ?? [],
  };
}, SCENE);

/** Wait until nothing sounds any more: a key played along with the bars is no answer. */
const quiet = async (page: Page) => {
  await expect.poll(() => snap(page).then((s) => s.open && !s.playing), { timeout: 20_000 }).toBe(true);
  await page.waitForTimeout(300);
};

/** Open the Mend quest of the piece with `cleared` steps behind it. */
const openQuest = async (page: Page, cleared: string[]) => {
  const errors = await openGame(page, '?device=virtual&learn=1', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
  await waitForScene(page, 'profile');
  await page.evaluate(async ([id, steps]) => {
    const { profiles } = window.__game.registry.get('context');
    await profiles.holdPiece(id);
    await profiles.saveLearnProgress(id, { ...profiles.learnProgressOf(id), mend: { cleared: steps as 'far'[], row: 0, rounds: 6 } });
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap');
  }, [PIECE, cleared] as const);
  await waitForScene(page, 'pieceMap');
  await clickButton(page, 'pieceMap', await reachButton(page, 'pieceMap', 'Mend'));
  await waitForScene(page, SCENE);
  return errors;
};

test.describe('The bars mixed up (ft_1_68)', () => {
  test('ft_1_68.AC10 the bars sound as written over a staff in another order; each bar played goes to its place, and then the phrase is played', async ({ page }) => {
    const errors = await openQuest(page, ['far', 'near']);
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe(true);
    const round = await snap(page);
    expect(round).toMatchObject({ step: 'follow', placed: 0, open: false, marks: [] });
    expect(round.sounded).toEqual(round.written);
    if (SHOTS) await page.waitForTimeout(2_500);
    await shot(page, 'mix-listen');
    await expect.poll(() => snap(page).then((s) => s.open), { timeout: 20_000 }).toBe(true);
    expect((await snap(page)).marks.sort()).toEqual([0, 1, 2, 3].map((part) => `partMark:${part}:ask`));
    await quiet(page);
    // a bar played too soon gets its cross, and what is asked sounds again
    await playWithVirtualPiano(page, [round.parts[2]![0]!]);
    await expect.poll(() => snap(page).then((s) => [s.missed, s.marks.includes('partMark:2:cross')])).toEqual([[0], true]);
    await shot(page, 'mix-wrong');
    await playWithVirtualPiano(page, round.parts[0]!);
    await expect.poll(() => snap(page).then((s) => [s.placed, s.marks.includes('partMark:0:tick')])).toEqual([1, true]);
    if (SHOTS) await page.waitForTimeout(400);
    await shot(page, 'mix-one');
    // slow keys, a slip among them, are not played over: only after a while with none the bar sounds again, and then it is played from its start
    const [first, second] = round.parts[1]!, slip = 37;
    for (const [i, key] of [first!, slip, second!].entries()) {
      await playWithVirtualPiano(page, [key]);
      await page.waitForTimeout(3_000);
      expect(await snap(page)).toMatchObject({ playing: false, played: i < 2 ? 1 : 2 });
    }
    // still thinking: the bar is not taken away yet
    await page.waitForTimeout(3_000);
    expect(await snap(page)).toMatchObject({ playing: false, played: 2 });
    await expect.poll(() => snap(page).then((s) => [s.playing, s.played]), { timeout: 8_000 }).toEqual([true, 0]);
    for (const [i, part] of round.parts.slice(1).entries()) {
      await playWithVirtualPiano(page, part);
      if (i < 2) await expect.poll(() => snap(page).then((s) => s.placed)).toBe(i + 2);
    }
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    expect((await snap(page)).missed).toEqual([0]);
    await shot(page, 'mix-play');
    await playWithVirtualPiano(page, round.written);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('over');
    await shot(page, 'mix-over');
    expect((await snap(page)).ended).toMatchObject({ row: 0, won: false });
    await clickToolbar(page, 'back');
    await waitForScene(page, 'pieceMap');
    expectNoErrors(errors);
  });

  test('ft_1_68.AC10 the halves of two bars, unlit: a wrong key never shows which half is asked', async ({ page }) => {
    const errors = await openQuest(page, ['far', 'near', 'follow', 'flagged', 'heard', 'order', 'key', 'two']);
    await expect.poll(() => snap(page).then((s) => s.open), { timeout: 20_000 }).toBe(true);
    const round = await snap(page);
    expect(round).toMatchObject({ step: 'halves', cursor: [] });
    await shot(page, 'halves-open');
    await quiet(page);
    const other = round.parts.findIndex((part) => part[0] !== round.parts[0]![0]);
    await playWithVirtualPiano(page, [round.parts[other]![0]!]);
    await expect.poll(() => snap(page).then((s) => s.missed)).toEqual([0]);
    expect((await snap(page)).cursor).toEqual([]);
    await shot(page, 'halves-wrong');
    await playWithVirtualPiano(page, round.parts[0]!);
    await expect.poll(() => snap(page).then((s) => s.placed)).toBe(1);
    expect((await snap(page)).cursor).toEqual([]);
    await shot(page, 'halves-one');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'pieceMap');
    expectNoErrors(errors);
  });

  test('ft_1_68.AC9 a step of the other kind opens by itself: the third round of mixed bars leads on to a missing note', async ({ page }) => {
    const errors = await openQuest(page, ['far', 'near', 'flagged']);
    await page.evaluate(([id]) => {
      const { profiles } = window.__game.registry.get('context');
      return profiles.saveLearnProgress(id!, { ...profiles.learnProgressOf(id!), mend: { cleared: ['far', 'near', 'flagged'], row: 2, rounds: 8 } });
    }, [PIECE]);
    await expect.poll(() => snap(page).then((s) => s.open), { timeout: 20_000 }).toBe(true);
    const round = await snap(page);
    for (const [i, part] of round.parts.entries()) {
      await playWithVirtualPiano(page, part);
      if (i < 3) await expect.poll(() => snap(page).then((s) => s.placed)).toBe(i + 1);
    }
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    await playWithVirtualPiano(page, round.written);
    await expect.poll(() => snap(page).then((s) => s.ended)).toMatchObject({ row: 3 });
    await page.waitForTimeout(1600);
    await playWithVirtualPiano(page, [60]);
    await waitForScene(page, 'mend');
    expect(await sceneTexts(page, 'mend')).toContain('5/10');
    expectNoErrors(errors);
  });
});
