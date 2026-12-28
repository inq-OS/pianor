// Covers ft_1_68.AC1, ft_1_68.AC7, ft_1_68.AC8, ft_1_68.AC9, ft_1_20.AC34.
// The Mend quest from the piece map: four bars sound whole with notes missing on the staff, the student plays them back and then plays the bar.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, expectNoErrors, openGame, playWithVirtualPiano, profileButton, reachButton, roundsKept, sceneTexts, showMenuPageWith, waitForScene } from './helpers';

const SCENE = 'mend';
const PIECE = process.env.MEND_PIECE ?? 'twinkle-twinkle';
const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

type Note = { tick: number; midi: number; bar: number };
type View = {
  phase: string; open: boolean; put: number; missed: Set<number>; again: boolean;
  round: { step: string; missing: number[]; fallen: { step: string; alter: number; octave: number }[]; play: { from: number; to: number }; gap: string; written: { notes: Note[] } };
  listenAlong: { isPlaying: boolean; notes: { midi: number }[] } | null;
  ended: { row: number; xp: number; won: boolean } | null;
  root: { list: { name: string }[] };
  children: { getByName(name: string): { list: { name: string }[] } | null };
};
/** The round on screen, read in one go. */
const snap = (page: Page) => page.evaluate((key) => {
  const v = window.__game.scene.getScene(key) as unknown as View;
  const { round } = v, { notes } = round.written;
  return {
    phase: v.phase, step: round.step, open: v.open, put: v.put, missed: [...v.missed], playing: v.listenAlong?.isPlaying ?? false, gap: round.gap,
    sounded: (v.listenAlong?.notes ?? []).map((n) => n.midi), written: notes.map((n) => n.midi), missing: round.missing.map((i) => notes[i]!.midi), fallen: round.fallen.length,
    choices: round.fallen.map((s) => 12 * (s.octave + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[s.step]! + s.alter),
    bars: notes.filter((n) => n.bar >= round.play.from && n.bar <= round.play.to).map((n) => n.midi), ended: v.ended,
    marks: v.children.getByName('questMarks')?.list.map((o) => o.name).filter((n) => /^(gap|fallen|mendMark)/.test(n)) ?? [],
  };
}, SCENE);
const kept = (page: Page) => page.evaluate((id) => window.__game.registry.get('context').profiles.learnProgressOf(id), PIECE);

/** Open the piece map with the piece in hand, and its Mend quest. */
const openQuest = async (page: Page, mend?: unknown) => {
  const errors = await openGame(page, '?device=virtual&learn=1', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
  await waitForScene(page, 'profile');
  await page.evaluate(async ([id, progress]) => {
    const { profiles } = window.__game.registry.get('context');
    await profiles.holdPiece(id);
    if (progress) await profiles.saveLearnProgress(id, { ...profiles.learnProgressOf(id), mend: progress });
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap');
  }, [PIECE, mend] as const);
  await waitForScene(page, 'pieceMap');
  if (SHOTS) await page.waitForTimeout(1_000);
  await shot(page, 'map-open');
  await clickButton(page, 'pieceMap', await reachButton(page, 'pieceMap', 'Mend'));
  await waitForScene(page, SCENE);
  return errors;
};

test.describe('Notes fell off (ft_1_68)', () => {
  test('ft_1_68.AC7 the bars sound whole over a staff with a note missing; a key counts once the gap was heard, the right one writes the note back, and the bar is played', async ({ page }) => {
    const errors = await openQuest(page);
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe(true);
    const round = await snap(page);
    expect(round).toMatchObject({ step: 'far', fallen: 3, open: false, marks: ['gap:0'] });
    expect(round.sounded).toEqual(round.written);
    const wrong = round.choices.find((m) => m !== round.missing[0])!;
    // before the gap was heard a key costs nothing
    await playWithVirtualPiano(page, [round.missing[0]! + 1]);
    expect((await snap(page)).missed).toEqual([]);
    await shot(page, 'far-listen');
    await expect.poll(() => snap(page).then((s) => s.open), { timeout: 20_000 }).toBe(true);
    expect((await snap(page)).marks).toEqual(['gap:0:next', 'mendMark:ask']);
    if (SHOTS) await page.waitForTimeout(300);
    await shot(page, 'far-open');
    // no key of the tune, or it might be played along with it
    await playWithVirtualPiano(page, [37]);
    await expect.poll(() => snap(page).then((s) => [s.missed, s.put])).toEqual([[0], 0]);
    await shot(page, 'far-wrong');
    // a fallen note that does not belong there gets its cross
    await playWithVirtualPiano(page, [wrong]);
    // at once, not only when the bars sound again: the first look that has the cross is a silent one
    let crossed: Awaited<ReturnType<typeof snap>> | null = null;
    await expect.poll(async () => {
      const now = await snap(page);
      if (now.marks.includes(`fallen:${round.choices.indexOf(wrong)}:cross`)) crossed ??= now;
      return crossed !== null;
    }, { intervals: [100] }).toBe(true);
    expect(crossed).toMatchObject({ playing: false });
    await shot(page, 'far-cross');
    // the bars with the gap sound again by themselves
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe(true);
    await playWithVirtualPiano(page, [round.missing[0]!]);
    await expect.poll(() => snap(page).then((s) => s.put)).toBe(1);
    await shot(page, 'far-mended');
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    await shot(page, 'far-play');
    // a wrong key on the way: the bar is asked again, at once
    await playWithVirtualPiano(page, [round.bars[0]! + 1, ...round.bars]);
    await expect.poll(() => snap(page).then((s) => s.marks)).toContain('mendMark:again');
    await playWithVirtualPiano(page, round.bars);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('over');
    await shot(page, 'far-over');
    // found at the second key: the round is played and paid, and does not count
    expect((await snap(page)).ended).toMatchObject({ row: 0, won: false });
    expect((await kept(page)).mend).toMatchObject({ cleared: [], row: 0, rounds: 1, last: round.gap });
    expect(await sceneTexts(page, SCENE)).toContain('1/10');
    // any key brings the next round, on another gap
    await page.waitForTimeout(1600);
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('find');
    expect((await snap(page)).gap).not.toBe(round.gap);
    // left while the bar is played again: the next visit starts clean
    await expect.poll(() => snap(page).then((s) => s.open), { timeout: 20_000 }).toBe(true);
    const second = await snap(page);
    await playWithVirtualPiano(page, second.missing);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    await playWithVirtualPiano(page, [second.bars[0]! + 1, ...second.bars]);
    await expect.poll(() => snap(page).then((s) => s.marks)).toEqual(['mendMark:again']);
    await clickToolbar(page, 'back');
    await waitForScene(page, 'pieceMap');
    await clickButton(page, 'pieceMap', await reachButton(page, 'pieceMap', 'Mend'));
    await waitForScene(page, SCENE);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('find');
    expect((await snap(page)).marks).toEqual(['gap:0']);
    await clickToolbar(page, 'back');
    await waitForScene(page, 'pieceMap');
    // core_24.AC6: the round played, the one left half way, and none of the one only looked at
    expect(await roundsKept(page)).toEqual([
      { kind: 'mend', step: 'far', of: 1, right: 0, wrong: 2, counted: false, plays: 2 },
      { kind: 'mend', step: 'far', of: 1, right: 1, wrong: 0, counted: false, plays: 1, left: true },
    ]);
    expectNoErrors(errors);
  });

  test('ft_1_68.AC7 a key played along with the tune is no answer, and after three wrong keys an arrow shows the way to the note', async ({ page }) => {
    const errors = await openQuest(page);
    await expect.poll(() => snap(page).then((s) => s.open), { timeout: 20_000 }).toBe(true);
    // a standing note as it sounds; the bars sound again by themselves when the gap was near their end
    const along = await page.waitForFunction((key) => {
      const v = window.__game.scene.getScene(key) as unknown as View & { sounding: number[] };
      const midi = v.listenAlong?.isPlaying ? v.sounding.find((m) => m !== v.round.written.notes[v.round.missing[0]!]!.midi) : undefined;
      if (midi === undefined) return null;
      window.__virtualDevice!.press(midi, 80);
      window.__virtualDevice!.release(midi);
      return { missed: v.missed.size, put: v.put, playing: v.listenAlong!.isPlaying };
    }, SCENE, { timeout: 20_000 });
    expect(await along.jsonValue()).toEqual({ missed: 0, put: 0, playing: true });
    // a key far below, no note of the tune
    for (const marks of ['ask', 'ask', 'way']) {
      await playWithVirtualPiano(page, [37]);
      await expect.poll(() => snap(page).then((s) => s.marks)).toContain(`mendMark:${marks}`);
    }
    await shot(page, 'far-way');
    expect((await snap(page)).missed).toEqual([0]);
    // the arrow shows the way from the last key, a step away too
    const way = () => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { lost: { way: number } }).lost.way, SCENE);
    const [gap] = (await snap(page)).missing;
    expect(await way()).toBe(gap! - 37);
    await playWithVirtualPiano(page, [gap! + 1]);
    await expect.poll(way).toBe(-1);
    await shot(page, 'near-way');
    await playWithVirtualPiano(page, [gap!]);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    expectNoErrors(errors);
  });

  test('ft_1_68.AC8 ft_1_68.AC9 a whole bar put back with one slip counts, and the third round in a row clears the last step: its note gold on the map and on the card', async ({ page }) => {
    const errors = await openQuest(page, { cleared: ['far', 'near', 'follow', 'flagged', 'heard', 'order', 'key', 'two', 'halves', 'sign'], row: 2, rounds: 12 });
    await expect.poll(() => snap(page).then((s) => s.open), { timeout: 20_000 }).toBe(true);
    const round = await snap(page);
    expect(round).toMatchObject({ step: 'bar', fallen: 0 });
    expect(round.missing).toEqual(round.bars);
    if (SHOTS) await page.waitForTimeout(300);
    await shot(page, 'bar-open');
    // one of four slipped is still three quarters right at the first key
    const slip = round.missing.length >= 4 ? [37] : [];
    await playWithVirtualPiano(page, [...slip, ...round.missing.slice(0, 1)]);
    await expect.poll(() => snap(page).then((s) => s.put)).toBe(1);
    await shot(page, 'bar-one-back');
    await playWithVirtualPiano(page, round.missing.slice(1));
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    await playWithVirtualPiano(page, round.bars);
    await expect.poll(() => snap(page).then((s) => s.ended?.won)).toBe(true);
    const progress = await kept(page);
    expect(progress.mend.cleared).toContain('bar');
    expect(progress.quests.mend).toBeDefined();
    await clickButton(page, SCENE, await reachButton(page, SCENE, 'Next round (or any key)'));
    await waitForScene(page, 'pieceMap');
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('pieceMap') as unknown as View).root.list.some((o) => o.name === 'quest:mend:won'))).toBe(true);
    if (SHOTS) await page.waitForTimeout(1_000);
    await shot(page, 'mend-map-won');
    await page.evaluate(() => {
      window.__game.scene.stop('pieceMap');
      window.__game.scene.start('menu');
    });
    await waitForScene(page, 'menu');
    await showMenuPageWith(page, 'Twinkle Twinkle Little Star');
    const signs = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('menu') as unknown as { children: { list: { name: string; list?: { name: string }[] }[] } };
      return scene.children.list.flatMap((o) => [o, ...(o.list ?? [])]).map((o) => o.name).filter((n) => n.startsWith('mendPrize'));
    });
    await expect.poll(signs).toEqual(['mendPrize:won']);
    await shot(page, 'mend-card');
    expectNoErrors(errors);
  });
});

test('ft_1_20.AC34 with slower examples the keys of Mend count only once the gap was heard at that speed', async ({ page }) => {
  const errors = await openQuest(page);
  await expect.poll(() => snap(page).then((s) => s.playing)).toBe(true);
  /** How long the keys wait from the round's start (ms). */
  const wait = () => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { heardFirst: { delay: number } | null }).heardFirst?.delay ?? null, SCENE);
  const usual = (await wait())!;
  await page.evaluate(async (key) => {
    await window.__game.registry.get('context').profiles.updateExampleSpeed(50);
    (window.__game.scene.getScene(key) as unknown as { playAnew(): void }).playAnew();
  }, SCENE);
  // the bars before the gap take twice as long, the moment after it stays
  const slow = (await wait())!;
  expect(slow).toBeGreaterThan(usual * 1.5);
  expect(slow).toBeLessThan(usual * 2);
  expect((await snap(page)).open).toBe(false);
  expectNoErrors(errors);
});
