// Covers ft_1_92.AC5 (and AC3 on the screen).
// Notes by ear from the stand: a known tune sounds whole while notes are missing on the staff, and the student finds them.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickToolbar, expectNoErrors, openFromStand, openGame, playWithVirtualPiano, roundsKept, sceneTexts, waitForScene } from './helpers';

const SCENE = 'byEar';
const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

type View = {
  phase: string; put: number; missed: Set<number>; sounds: string; step: { id: string };
  round: { missing: number[]; written: { notes: { midi: number }[] } };
  listenAlong: { isPlaying: boolean } | null;
  ended: { row: number; xp: number } | null;
  children: { getByName(name: string): { list: { name: string; visible: boolean }[] } | null };
};
const snap = (page: Page) => page.evaluate((key) => {
  const v = window.__game.scene.getScene(key) as unknown as View, marks = v.children.getByName('roundMarks')?.list ?? [];
  return {
    phase: v.phase, put: v.put, missed: [...v.missed], step: v.step.id, playing: v.listenAlong?.isPlaying === true ? v.sounds : null, row: v.ended?.row,
    own: v.round.missing.map((i) => v.round.written.notes[i]!.midi),
    marks: marks.map((o) => o.name).filter((n) => /^(gap|roundMark|sign)/.test(n)), lit: marks.some((o) => o.name.startsWith('light:') && o.visible),
  };
}, SCENE);
const kept = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.byEarProgress);

/** The room of a new player, and the trainer from the stand's panel; `progress` kept before it opens. */
const openByEar = async (page: Page, progress?: unknown) => {
  const errors = await openGame(page, '?device=virtual', 'en');
  await waitForScene(page, 'menu');
  if (progress) await page.evaluate((p) => window.__game.registry.get('context').profiles.saveByEar(p), progress);
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('profile'); });
  await waitForScene(page, 'profile');
  await openFromStand(page, 'Missing notes: find them by ear');
  await waitForScene(page, SCENE);
  return errors;
};

test.describe('Notes by ear (ft_1_92)', () => {
  test('ft_1_92.AC5 the tune sounds with its missing note, whose place lights up; the right key writes it, the tune sounds again and the round is counted', async ({ page }) => {
    const errors = await openByEar(page);
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('asked');
    // the first step tells the way to the note from the start
    expect(await snap(page)).toMatchObject({ step: 'way', phase: 'play', put: 0, marks: ['gap:0', 'sign'] });
    await expect.poll(() => snap(page).then((s) => s.lit), { timeout: 30_000 }).toBe(true);
    await shot(page, '1-sounding');
    await expect.poll(() => snap(page).then((s) => s.playing), { timeout: 30_000 }).toBeNull();
    const round = await snap(page);
    expect(round).toMatchObject({ marks: ['gap:0:next', 'sign'], lit: false });
    await shot(page, '2-turn');
    await playWithVirtualPiano(page, round.own);
    await expect.poll(() => snap(page).then((s) => [s.phase, s.row])).toEqual(['over', 1]);
    expect((await snap(page)).marks).toEqual(['roundMark:tick']);
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('whole');
    await shot(page, '3-found');
    expect(await kept(page)).toMatchObject({ cleared: [], row: 1, rounds: 1 });
    expect(await sceneTexts(page, SCENE)).toContain('1/4');
    // any key brings the next one
    await expect.poll(() => snap(page).then((s) => s.playing), { timeout: 30_000 }).toBeNull();
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });

  test('ft_1_92.AC3 ft_1_92.AC5 after three wrong keys an arrow shows the way, and the round does not count', async ({ page }) => {
    const errors = await openByEar(page, { cleared: ['way'], row: 2, rowOf: 'one', rounds: 5 });
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('asked');
    const { step, own } = await snap(page), [right] = own as [number];
    expect(step).toBe('one');
    // the first key only ends the listening
    await playWithVirtualPiano(page, [right + 1, right + 1, right - 1]);
    await expect.poll(() => snap(page).then((s) => [s.missed.length, s.put])).toEqual([1, 0]);
    expect((await snap(page)).marks).toEqual(['gap:0:next', 'roundMark:ask']);
    await playWithVirtualPiano(page, [right + 5]);
    await expect.poll(() => snap(page).then((s) => s.marks)).toEqual(['gap:0:next', 'roundMark:direction']);
    await shot(page, '4-way');
    // with no key it soon sounds again, the arrow standing
    await expect.poll(() => snap(page).then((s) => [s.playing, s.marks.at(-1)])).toEqual(['asked', 'roundMark:direction']);
    await playWithVirtualPiano(page, [right]);
    await expect.poll(() => snap(page).then((s) => [s.phase, s.row])).toEqual(['over', 0]);
    expect(await kept(page)).toMatchObject({ cleared: ['way'], row: 0 });
    expect(await roundsKept(page)).toEqual([{ kind: 'byear', step: 'one', of: 1, right: 0, wrong: 3, counted: false }]);
    expectNoErrors(errors);
  });

  for (const [at, cleared, id] of [[5, ['way', 'one'], 'two'], [6, ['way', 'one', 'two'], 'bar']] as const) {
    test(`ft_1_92.AC5 several missing notes are found one after the other, and the step ${id} is cleared with a third counted round`, async ({ page }) => {
      const errors = await openByEar(page, { cleared, row: 2, rowOf: id, rounds: 9 });
      const { step, own } = await snap(page);
      expect([step, own.length > 1]).toEqual([id, true]);
      for (const [i, midi] of own.entries()) {
        await playWithVirtualPiano(page, [midi]);
        await expect.poll(() => snap(page).then((s) => s.put)).toBe(i + 1);
        if (i === 0) await shot(page, `${at}-${id}`);
      }
      await expect.poll(() => snap(page).then((s) => [s.phase, s.missed.length, s.row])).toEqual(['over', 0, 3]);
      expect((await kept(page)).cleared).toContain(id);
      expectNoErrors(errors);
    });
  }
});
