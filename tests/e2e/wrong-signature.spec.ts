// Covers ft_1_68.AC11, ft_1_68.AC9.
// The Mend quest's wrong signature: four bars sound as written over a page in another key; a note played as it sounded mends its letter, the last one the signature.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, expectNoErrors, openGame, playWithVirtualPiano, profileButton, reachButton, roundsKept, waitForScene } from './helpers';

const SCENE = 'wrongSignature';
const PIECE = process.env.MEND_PIECE ?? 'twinkle-twinkle';
const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

type Notes = { bar: number; tick: number; midi: number }[];
type View = {
  phase: string; open: boolean; mended: Set<string>; missed: Set<number>;
  round: { step: string; fifths: number; play: { from: number; to: number }; wrong: { letter: string; note: number }[]; written: { notes: Notes; keyMap: { fifths: number }[] } };
  listenAlong: { isPlaying: boolean; notes: { midi: number }[] } | null;
  ended: { row: number; won: boolean } | null;
  session: { written: { notes: Notes; keyMap: { fifths: number }[] } } | null;
  children: { getByName(name: string): { list: { name: string }[] } | null };
};
/** The round on screen, read in one go: the page and its signature, what sounded, the keys that mend it, and the marks. */
const snap = (page: Page) => page.evaluate((key) => {
  const v = window.__game.scene.getScene(key) as unknown as View, { round } = v, { notes } = round.written;
  return {
    phase: v.phase, step: round.step, open: v.open, mended: [...v.mended], missed: [...v.missed], playing: v.listenAlong?.isPlaying ?? false, ended: v.ended,
    sounded: (v.listenAlong?.notes ?? []).map((n) => n.midi), written: notes.map((n) => n.midi), own: round.written.keyMap[0]!.fifths,
    page: v.session!.written.notes.map((n) => n.midi), fifths: v.session!.written.keyMap[0]!.fifths, printed: round.fifths,
    right: round.wrong.map((w) => notes[w.note]!.midi), wrong: round.wrong.map((w) => w.note), letters: round.wrong.map((w) => w.letter),
    bars: notes.filter((n) => n.bar >= round.play.from && n.bar <= round.play.to).map((n) => n.midi),
    marks: v.children.getByName('questMarks')?.list.map((o) => o.name) ?? [],
  };
}, SCENE);

/** Open the Mend quest of the piece with `cleared` steps behind it. */
const openQuest = async (page: Page, cleared: string[], row = 0) => {
  const errors = await openGame(page, '?device=virtual&learn=1', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
  await waitForScene(page, 'profile');
  await page.evaluate(async ([id, steps, n]) => {
    const { profiles } = window.__game.registry.get('context');
    await profiles.holdPiece(id);
    await profiles.saveLearnProgress(id, { ...profiles.learnProgressOf(id), mend: { cleared: steps as 'far'[], row: n, rounds: 6 } });
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap');
  }, [PIECE, cleared, row] as const);
  await waitForScene(page, 'pieceMap');
  await clickButton(page, 'pieceMap', await reachButton(page, 'pieceMap', 'Mend'));
  await waitForScene(page, SCENE);
  return errors;
};
const opened = (page: Page) => expect.poll(() => snap(page).then((s) => s.open), { timeout: 20_000 }).toBe(true);

test.describe('The wrong signature (ft_1_68)', () => {
  test('ft_1_68.AC11 the page has another signature than what sounds; the keys that sounded mend it, and the bars are played under the right one', async ({ page }) => {
    const errors = await openQuest(page, ['far', 'near', 'follow'], 2);
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe(true);
    const round = await snap(page);
    expect(round).toMatchObject({ step: 'flagged', open: false, fifths: round.printed });
    expect(round.sounded).toEqual(round.written);
    expect(round.page).not.toEqual(round.written);
    await shot(page, 'sign-listen');
    await opened(page);
    // the places are shown in the first step
    expect((await snap(page)).marks).toEqual(expect.arrayContaining(['signMark:ask', ...round.letters.map((l) => `noteMark:${l}:ask`)]));
    await shot(page, 'sign-open');
    for (const [i, key] of round.right.entries()) {
      await playWithVirtualPiano(page, [key]);
      await expect.poll(() => snap(page).then((s) => s.mended.length)).toBe(i + 1);
    }
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    expect((await snap(page)).marks).toContain('signMark:tick');
    await shot(page, 'sign-play');
    await playWithVirtualPiano(page, round.bars);
    await expect.poll(() => snap(page).then((s) => s.ended)).toMatchObject({ row: 3 });
    expect((await snap(page)).missed).toEqual([]);
    await shot(page, 'sign-over');
    // the third in a row clears the step, and the next one is of the fallen notes
    await page.waitForTimeout(1600);
    await playWithVirtualPiano(page, [60]);
    await waitForScene(page, 'mend');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'pieceMap');
    expectNoErrors(errors);
  });

  test('ft_1_68.AC11 a far key shows no place; a wrong key sounds the bar again, a second one shows the place and a third its sign, and each letter found stands with its own', async ({ page }) => {
    const errors = await openQuest(page, ['far', 'near', 'follow', 'flagged', 'heard', 'order']);
    await opened(page);
    const round = await snap(page);
    expect(round.step).toBe('key');
    expect(round.letters.length).toBeGreaterThan(2);
    const noteMarks = () => snap(page).then((s) => s.marks.filter((m) => m.startsWith('noteMark')));
    expect(await noteMarks()).toEqual([]);
    await shot(page, 'key-open');
    // C2 is in no melody here: it is never the right key, nor its octave when C stands as written
    const never = 37;
    for (const [i, marks] of [[], [`noteMark:${round.letters[0]}:ask`], [`noteMark:${round.letters[0]}:sign`]].entries()) {
      await playWithVirtualPiano(page, [never]);
      await expect.poll(() => snap(page).then((s) => s.marks.includes('signMark:cross'))).toBe(true);
      await expect.poll(noteMarks).toEqual(marks);
      await shot(page, `key-wrong-${i + 1}`);
      await expect.poll(() => snap(page).then((s) => [s.playing, s.marks.includes('signMark:ask')]), { timeout: 15_000 }).toEqual([false, true]);
      // the help given stays until its letter is found
    }
    expect((await snap(page)).missed).toEqual([0]);
    // the last letter first: any order is right
    await playWithVirtualPiano(page, [round.right.at(-1)!]);
    await expect.poll(() => snap(page).then((s) => s.mended)).toEqual([round.letters.at(-1)]);
    const one = await snap(page);
    expect([one.fifths, one.page[round.wrong.at(-1)!]]).toEqual([round.printed, round.right.at(-1)]);
    await shot(page, 'key-one');
    await playWithVirtualPiano(page, round.right.slice(0, -1));
    await expect.poll(() => snap(page).then((s) => [s.phase, s.fifths])).toEqual(['play', round.own]);
    await shot(page, 'key-play');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'pieceMap');
    expectNoErrors(errors);
  });

  test('ft_1_68.AC11 the last step may stand in another key; the right letter in another octave is no slip, and the found page is played under its own signature', async ({ page }) => {
    const errors = await openQuest(page, ['far', 'near', 'follow', 'flagged', 'heard', 'order', 'key', 'two', 'halves']);
    await opened(page);
    const round = await snap(page);
    expect(round.step).toBe('sign');
    expect(round.marks.filter((m) => m.startsWith('noteMark'))).toEqual([]);
    await shot(page, 'last-open');
    // two octaves off, on the keyboard whatever key the round stands in
    const far = round.right[0]! + (round.right[0]! > 72 ? -24 : 24);
    await playWithVirtualPiano(page, [far]);
    await page.waitForTimeout(300);
    expect(await snap(page)).toMatchObject({ mended: [], missed: [] });
    // again: an arrow shows the way
    await playWithVirtualPiano(page, [far]);
    await expect.poll(() => snap(page).then((s) => s.marks)).toContain('signMark:octave');
    await shot(page, 'last-octave');
    await playWithVirtualPiano(page, round.right);
    await expect.poll(() => snap(page).then((s) => [s.phase, s.fifths])).toEqual(['play', round.own]);
    await shot(page, 'last-play');
    await playWithVirtualPiano(page, round.bars);
    await expect.poll(() => snap(page).then((s) => s.ended)).toMatchObject({ row: 1 });
    // core_24.AC6: kept for the report on real play
    expect(await roundsKept(page)).toEqual([{ kind: 'mend', step: 'sign', of: round.right.length, right: round.right.length, wrong: 0, counted: true, plays: 1 }]);
    expectNoErrors(errors);
  });
});
