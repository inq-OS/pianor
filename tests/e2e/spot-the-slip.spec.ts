// Covers ft_1_68.AC1, ft_1_68.AC5, ft_1_68.AC6.
// The Ear quest from the piece map: four bars sound with one note wrong, the student presses the bar and plays it as written.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, expectNoErrors, openGame, playWithVirtualPiano, profileButton, reachButton, roundsKept, sceneTexts, showMenuPageWith, totalXp, waitForScene } from './helpers';

const SCENE = 'spotTheSlip';
const PIECE = process.env.SLIP_PIECE ?? 'twinkle-twinkle';
const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

type Note = { tick: number; midi: number; bar: number; track: string };
type View = {
  phase: string; missed: Set<number>;
  round: { step: string; place: number; places: { from: number; to: number }[]; note: number; midi: number; hand?: string; time?: { onsets: { written: number[]; heard: number[] } }; written: { notes: Note[] }; heard: { notes: Note[] } };
  listenAlong: { isPlaying: boolean; notes: { midi: number }[] } | null;
  ended: { row: number; xp: number; won: boolean } | null;
  root: { list: { name: string }[] };
  children: { getByName(name: string): { list: { name: string }[] } | null };
};
/** The round on screen, read in one go. */
const snap = (page: Page) => page.evaluate((key) => {
  const v = window.__game.scene.getScene(key) as unknown as View;
  const { round } = v, place = round.places[round.place]!;
  return {
    phase: v.phase, step: round.step, time: round.time?.onsets, lengths: v.children.getByName('questMarks')?.list.some((o) => o.name === 'slipLengths') ?? false, place: round.place, missed: [...v.missed], playing: v.listenAlong?.isPlaying ?? false,
    sounded: (v.listenAlong?.notes ?? []).map((n) => n.midi), written: round.written.notes.map((n) => n.midi), slip: { note: round.note, midi: round.midi },
    bar: round.written.notes.filter((n) => n.bar >= place.from && n.bar <= place.to).map((n) => n.midi), ended: v.ended,
    marks: v.children.getByName('questMarks')?.list.map((o) => o.name).filter((n) => n.startsWith('slipMark:')) ?? [],
  };
}, SCENE);
const kept = (page: Page) => page.evaluate((id) => window.__game.registry.get('context').profiles.learnProgressOf(id), PIECE);
const pressBar = async (page: Page, place: number) => clickButton(page, SCENE, await reachButton(page, SCENE, `Bar ${place + 1}: the wrong note is here`));

/** Play the keys at these moments, all in the page and stamped with them, so the gaps are true on a slow machine too. */
const playAt = (page: Page, midis: number[], ms: number[]) => page.evaluate(async ([keys, at]) => {
  const start = performance.now();
  for (const [i, midi] of keys.entries()) {
    const due = start + at[i]! - at[0]!;
    await new Promise((done) => { setTimeout(done, Math.max(0, due - performance.now())); });
    window.__virtualDevice!.press(midi, 80, due);
    window.__virtualDevice!.release(midi);
  }
}, [midis, ms] as const);

/** Open the piece map with the piece in hand, and its Ear quest. */
const openQuest = async (page: Page, ear?: unknown, piece = PIECE) => {
  const errors = await openGame(page, '?device=virtual&learn=1', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
  await waitForScene(page, 'profile');
  await page.evaluate(async ([id, progress]) => {
    const { profiles } = window.__game.registry.get('context');
    await profiles.holdPiece(id);
    if (progress) await profiles.saveLearnProgress(id, { ...profiles.learnProgressOf(id), ear: progress });
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap');
  }, [piece, ear] as const);
  await waitForScene(page, 'pieceMap');
  if (SHOTS) await page.waitForTimeout(1_000);
  await shot(page, 'map-open');
  await clickButton(page, 'pieceMap', await reachButton(page, 'pieceMap', 'Fox ear'));
  await waitForScene(page, SCENE);
  return errors;
};

test.describe('Spot the slip (ft_1_68)', () => {
  test('ft_1_68.AC5 four bars sound with one wrong note; a wrong bar gets a cross, the right one is played as written until every key is right', async ({ page }) => {
    const errors = await openQuest(page);
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe(true);
    const round = await snap(page);
    // what sounds is what is written but for the slip
    expect(round.sounded.filter((midi, i) => midi !== round.written[i])).toEqual([round.slip.midi]);
    // the bars can be pressed once the first one was heard
    expect(round.marks).toEqual([]);
    // stopped before that, they wait for the next listening
    await clickButton(page, SCENE, await reachButton(page, SCENE, 'Stop'));
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe(false);
    await page.waitForTimeout(300);
    expect((await snap(page)).marks).toEqual([]);
    await clickButton(page, SCENE, await reachButton(page, SCENE, 'Listen again: one note is wrong'));
    await expect.poll(() => snap(page).then((s) => s.marks)).toEqual([0, 1, 2, 3].map((p) => `slipMark:${p}:ask`));
    if (SHOTS) await page.waitForTimeout(900);
    await shot(page, 'listen');
    const wrong = (round.place + 1) % 4;
    await pressBar(page, wrong);
    await expect.poll(() => snap(page).then((s) => s.missed)).toEqual([wrong]);
    expect((await snap(page)).marks).toContain(`slipMark:${wrong}:cross`);
    // the bars sound again by themselves
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe(true);
    await shot(page, 'missed');
    await pressBar(page, round.place);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    await shot(page, 'play');
    const before = await totalXp(page);
    // a wrong key on the way: the bar is asked again, at once
    await playWithVirtualPiano(page, [round.bar[0]! + 1, ...round.bar]);
    await expect.poll(() => snap(page)).toMatchObject({ phase: 'play', marks: expect.arrayContaining([`slipMark:${round.place}:again`]) });
    await shot(page, 'again');
    await playWithVirtualPiano(page, round.bar);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('over');
    await shot(page, 'over');
    // found at the second press: the round is played and paid, and does not count
    expect((await snap(page)).ended).toMatchObject({ row: 0, won: false });
    expect((await kept(page)).ear).toMatchObject({ cleared: [], row: 0, rounds: 1 });
    expect(await totalXp(page)).toBeGreaterThanOrEqual(before);
    expect(await sceneTexts(page, SCENE)).toContain('1/6');
    // any key brings the next round, on another note
    await page.waitForTimeout(1600);
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('find');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'pieceMap');
    // core_24.AC6: the round played is kept, the one only looked at is none
    expect(await roundsKept(page)).toEqual([{ kind: 'ear', step: 'outside', of: 1, right: 0, wrong: 1, counted: false, plays: 2 }]);
    expectNoErrors(errors);
  });

  test('ft_1_68.AC6 the third round found in a row clears the last step: the quest is won, its fox on the map and on the card', async ({ page }) => {
    const errors = await openQuest(page, { cleared: ['outside', 'held', 'unlit', 'traded', 'dotted'], row: 2, rounds: 5 });
    const round = await snap(page);
    expect(round.step).toBe('swapped');
    // the bar may be pressed while the notes still sound
    await expect.poll(() => snap(page).then((s) => s.marks.length)).toBe(4);
    await pressBar(page, round.place);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    await playWithVirtualPiano(page, round.bar);
    await expect.poll(() => snap(page).then((s) => s.ended?.won)).toBe(true);
    await shot(page, 'won');
    const progress = await kept(page);
    expect(progress.ear.cleared).toEqual(['outside', 'held', 'unlit', 'traded', 'dotted', 'swapped']);
    expect(progress.quests.ear).toBeDefined();
    await clickButton(page, SCENE, await reachButton(page, SCENE, 'Next round (or any key)'));
    await waitForScene(page, 'pieceMap');
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('pieceMap') as unknown as View).root.list.some((o) => o.name === 'quest:ear:won'))).toBe(true);
    if (SHOTS) await page.waitForTimeout(1_000);
    await shot(page, 'map-won');
    await page.evaluate(() => {
      window.__game.scene.stop('pieceMap');
      window.__game.scene.start('menu');
    });
    await waitForScene(page, 'menu');
    await showMenuPageWith(page, 'Twinkle Twinkle Little Star');
    const signs = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('menu') as unknown as { children: { list: { name: string; list?: { name: string }[] }[] } };
      return scene.children.list.flatMap((o) => [o, ...(o.list ?? [])]).map((o) => o.name).filter((n) => n.startsWith('foxPrize'));
    });
    await expect.poll(signs).toEqual(['foxPrize:won']);
    await shot(page, 'card');
    expectNoErrors(errors);
  });

  test('ft_1_68.AC12 one note has the wrong length: the bar found shows both lengths, and is asked again until it is played in the written rhythm', async ({ page }) => {
    const errors = await openQuest(page, { cleared: ['outside'], row: 0, rounds: 3 });
    const round = await snap(page);
    expect(round.step).toBe('held');
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe(true);
    // every key is the written one
    expect((await snap(page)).sounded).toEqual(round.written);
    await expect.poll(() => snap(page).then((s) => s.marks.length), { timeout: 20_000 }).toBe(4);
    await shot(page, 'time-listen');
    await pressBar(page, round.place);
    await expect.poll(() => snap(page)).toMatchObject({ phase: 'play', lengths: true });
    await shot(page, 'time-play');
    // as it was heard: the right keys in the wrong rhythm; the bar sounds as written and is asked again
    await playAt(page, round.bar, round.time!.heard);
    await expect.poll(() => snap(page)).toMatchObject({ phase: 'play', playing: true, marks: expect.arrayContaining([`slipMark:${round.place}:again`, `slipMark:${round.place}:time`]) });
    // the strip's ear sounds it as often as the student asks
    await clickButton(page, SCENE, await reachButton(page, SCENE, 'Stop'));
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe(false);
    await clickButton(page, SCENE, await reachButton(page, SCENE, 'Listen to the bar as written'));
    await expect.poll(() => snap(page)).toMatchObject({ playing: true, sounded: round.bar });
    await shot(page, 'time-again');
    await playAt(page, round.bar, round.time!.written);
    await expect.poll(() => snap(page)).toMatchObject({ phase: 'over', playing: false, ended: { row: 1 }, marks: [`slipMark:${round.place}:tick`] });
    await shot(page, 'time-over');
    expect((await kept(page)).ear).toMatchObject({ cleared: ['outside'], row: 1 });
    await clickToolbar(page, 'back');
    await waitForScene(page, 'pieceMap');
    expect(await roundsKept(page)).toEqual([{ kind: 'ear', step: 'held', of: 1, right: 1, wrong: 0, counted: true, plays: 2 }]);
    expectNoErrors(errors);
  });

  test('ft_1_68.AC12 in a piece for two hands the two lengths under the note can be seen', async ({ page }) => {
    const errors = await openQuest(page, { cleared: ['outside'], row: 0, rounds: 3 }, 'amazing-grace');
    const round = await snap(page);
    expect(round.step).toBe('held');
    await expect.poll(() => snap(page).then((s) => s.marks.length), { timeout: 30_000 }).toBe(4);
    await pressBar(page, round.place);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    await shot(page, 'two-hands');
    // the picture is as wide as the longer of the two, in art pixels: a note's head is about 4
    const width = () => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { children: { getByName(name: string): { list: { name: string; displayWidth: number }[] } | null } })
      .children.getByName('questMarks')?.list.find((o) => o.name === 'slipLengths')?.displayWidth ?? 0, SCENE);
    await expect.poll(width).toBeGreaterThan(10);
    expectNoErrors(errors);
  });
});
