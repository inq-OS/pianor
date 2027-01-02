// Covers ft_1_49.AC2, ft_1_49.AC3, ft_1_49.AC5, ft_1_49.AC8, ft_1_49.AC10.
// The stand's eye opens First sight (ft_1_49 slice 2): a new passage on the staff, played in Tempo mode on the strict clock.
// Nothing played: every note is missed and the passage still ends at its last bar; numbers stand by the staff and the first
// play is counted (+XP, one record), the same passage again is not. The cover hides the notes being played.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, bandAction, clickButton, clickToolbar, expectNoErrors, openDetails, openFromStand, openGame, openPiece, openSettings, playOnTheClock, playWithKeys, playWithVirtualPiano, profileButton, reachButton, sceneButton, sceneTexts, toScoreScreen, totalXp, waitForScene } from './helpers';

const SCENE = 'firstSight';
const BARS_TIP = 'Bars in a passage';
type View = {
  passage: { seed: string; chart: { notes: unknown[]; bars: unknown[]; tempoMap: { bpm: number }[] } };
  result: { measures: { notes: number; rightOnTime: number }; counted: { xp: { total: number } } | null } | null;
  session: { transport: { started: boolean }; staffView: { coverSpans: unknown[] } | null } | null;
  setFrame(change: { bpm?: number; bars?: number; level?: number }): void;
  cover: string;
};
/** What the screen holds now, read in one go. */
const snap = (page: Page) => page.evaluate((key) => {
  const v = window.__game.scene.getScene(key) as unknown as View;
  return {
    seed: v.passage.seed, bpm: v.passage.chart.tempoMap[0]!.bpm, bars: v.passage.chart.bars.length, notes: v.passage.chart.notes.length, done: v.result !== null,
    measures: v.result?.measures ?? null, counted: v.result?.counted ?? null, covers: v.session?.staffView?.coverSpans.length ?? 0,
  };
}, SCENE);
const logSize = (page: Page) => page.evaluate(() => (window.__game.registry.get('context') as { profiles: { sightLog: { passages: unknown[] } } }).profiles.sightLog.passages.length);

/** The records of sight-reading in the player's knowledge document. */
const sightEvidence = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context') as { profiles: { profile: { id: string }; knowledgeOf(id: string): Promise<{ evidence: { topics: string[]; items: number; firstTry: number }[] }> } };
  return (await profiles.knowledgeOf(profiles.profile.id)).evidence.filter((e) => e.topics.includes('Q3')).map(({ items, firstTry }) => ({ items, firstTry }));
});
/** The pieces kept as first sights. */
const keptPieces = (page: Page) => page.evaluate(() => (window.__game.registry.get('context') as { profiles: { sightLog: { pieces?: { piece: string; right: number; notes: number }[] } } }).profiles.sightLog.pieces ?? []);

const openSight = async (page: Page) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
  await waitForScene(page, 'profile');
  await openFromStand(page, 'First sight');
  await waitForScene(page, SCENE);
  // the shortest, fastest frame keeps the test short: four bars at the fastest tempo
  await page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as View).setFrame({ bars: 4, bpm: 144 }), SCENE);
  // the passage is written once the frame settles
  await expect.poll(() => snap(page).then((x) => x.bpm)).toBe(144);
  return errors;
};

test.describe('First sight (ft_1_49)', () => {
  test('ft_1_49.AC2 ft_1_49.AC5 ft_1_49.AC8 ft_1_49.AC9 a passage never waits and ends at its last bar; only its first play counts and writes evidence', async ({ page }) => {
    const errors = await openSight(page);
    const { bars, notes, seed } = await snap(page);
    expect(bars).toBe(4);
    const before = await totalXp(page);
    // any key starts the count-in; then nothing is played and the clock runs on to the end
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => snap(page).then((x) => x.done), { timeout: 30_000 }).toBe(true);
    expect((await snap(page)).measures).toMatchObject({ notes, rightOnTime: 0 });
    expect(await logSize(page)).toBe(1);
    await expect.poll(() => totalXp(page)).toBe(before + 1);
    await expect.poll(() => sightEvidence(page)).toEqual([{ items: notes, firstTry: 0 }]);
    // numbers only by the staff: the count, the pulse's percent and the XP (d312)
    const texts = await sceneTexts(page, SCENE);
    expect(texts).toContain(`0/${notes}`);
    expect(texts).toContain('0%');
    expect(texts).toContain('+1 XP');
    // the same passage again: played and measured, never counted
    await clickButton(page, SCENE, await reachButton(page, SCENE, 'Same passage again: not counted'));
    await expect.poll(() => snap(page).then((x) => x.done)).toBe(false);
    expect((await snap(page)).seed).toBe(seed);
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => snap(page).then((x) => x.done), { timeout: 30_000 }).toBe(true);
    expect((await snap(page)).counted).toBeNull();
    expect(await logSize(page)).toBe(1);
    expect(await sightEvidence(page)).toHaveLength(1);
    expect(await sceneTexts(page, SCENE)).not.toContain('+1 XP');
    // a key after the result brings a new passage
    await page.waitForTimeout(2100);
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => snap(page).then((x) => x.seed)).not.toBe(seed);
    expectNoErrors(errors);
  });

  test('core_21.AC48 a passage shows the slurs of its tune, and none once the teacher switched them off for the player', async ({ page }) => {
    await openSight(page);
    const signs = () => page.evaluate((key) => {
      const { chart } = (window.__game.scene.getScene(key) as unknown as { passage: { chart: { slurs?: unknown[]; directions?: unknown[] } } }).passage;
      return (chart.slurs?.length ?? 0) + (chart.directions?.length ?? 0);
    }, SCENE);
    expect(await signs()).toBeGreaterThan(0);
    await page.evaluate(() => (window.__game.registry.get('context') as unknown as { profiles: { updateLearnSettings(c: unknown): Promise<unknown> } }).profiles.updateLearnSettings({ madeSigns: false }));
    const before = (await snap(page)).seed;
    await page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as View).setFrame({ bars: 8 }), SCENE);
    await expect.poll(() => snap(page).then((x) => x.seed)).not.toBe(before);
    expect(await signs()).toBe(0);
  });

  test('ft_1_58.AC14 the focus menu offers jazz manouche, cool jazz and a blues: the passage is swung, or a waltz, and counts as read in that style', async ({ page }) => {
    const errors = await openSight(page);
    const { seed } = await snap(page);
    await page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { setFrame(change: object): void }).setFrame({ level: 6 }), SCENE);
    // the new level's passage comes a moment later and would close a menu opened before it
    await expect.poll(() => snap(page).then((x) => x.seed)).not.toBe(seed);
    for (const [label, style] of [['Blues, swung', 'blues'], ['Cool jazz, swung', 'cool'], ['Jazz manouche, swung or a waltz', 'manouche']] as const) {
      const now = await page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { focusLabel(): string }).focusLabel(), SCENE);
      await clickButton(page, SCENE, await reachButton(page, SCENE, `Focus: what the passages train: ${now}`));
      await expect.poll(async () => (await sceneButton(page, SCENE, label)) >= 0).toBe(true);
      if (process.env.SIGHT_PREVIEW) await page.screenshot({ path: `${process.env.SIGHT_PREVIEW}-menu-${style}.png` });
      await clickButton(page, SCENE, await sceneButton(page, SCENE, label));
      await expect.poll(() => page.evaluate((key) => {
        const v = window.__game.scene.getScene(key) as unknown as { passage: { chart: { swing?: boolean }; meta: string; abc: string } };
        return [v.passage.chart.swing ?? v.passage.abc.includes('M:3/4'), (JSON.parse(v.passage.meta) as { tags: string[] }).tags];
      }, SCENE)).toEqual([true, [style]]);
      if (process.env.SIGHT_PREVIEW) await page.screenshot({ path: `${process.env.SIGHT_PREVIEW}-${style}.png` });
    }
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => snap(page).then((x) => x.done), { timeout: 30_000 }).toBe(true);
    expect(await page.evaluate(() => (window.__game.registry.get('context') as { profiles: { sightLog: { passages: { focus: string }[] } } }).profiles.sightLog.passages.at(-1)!.focus)).toBe('style-manouche');
    expectNoErrors(errors);
  });

  test('ft_1_58.AC19 a style above the student\'s level says so: the focus menu names its level, the strip shows both levels, and at the student\'s own level there is no sign', async ({ page }) => {
    const errors = await openSight(page);
    const setFrame = (level: number) => page.evaluate(({ key, level }) => (window.__game.scene.getScene(key) as unknown as View).setFrame({ level }), { key: SCENE, level });
    await setFrame(2);
    await expect.poll(() => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { passage: { level: number } }).passage.level, SCENE)).toBe(2);
    expect((await sceneTexts(page, SCENE)).join(' ')).not.toContain('<');
    // a piece being learned that is above the student's level
    await page.evaluate((key) => { (window.__game.scene.getScene(key) as unknown as { learnedTraits(): object }).learnedTraits = () => ({ level: 4 }); }, SCENE);
    await clickButton(page, SCENE, await reachButton(page, SCENE, 'Focus: what the passages train: Any music'));
    const cool = async () => page.evaluate((key) => (window.__game.scene.getScene(key).buttons as { options: { label: string; tooltip?: string } }[]).find((b) => b.options.label === 'Cool jazz, swung')?.options.tooltip, SCENE);
    await expect.poll(cool).toBe('Cool jazz, swung: level 5');
    expect(await page.evaluate((key) => (window.__game.scene.getScene(key).buttons as { options: { label: string; tooltip?: string } }[]).find((b) => b.options.label === 'Like my piece')?.options.tooltip, SCENE)).toBe('Like my piece: level 4');
    expect(await sceneButton(page, SCENE, 'Level of the passages: 5')).toBeGreaterThanOrEqual(0); // at the head of the styles' row
    await clickButton(page, SCENE, await sceneButton(page, SCENE, 'Cool jazz, swung'));
    await expect.poll(() => sceneTexts(page, SCENE)).toContain('2 < 5');
    await setFrame(6);
    await expect.poll(async () => (await sceneTexts(page, SCENE)).join(' ')).not.toContain('<');
    expectNoErrors(errors);
  });

  test('ft_1_58.AC17 the bars button offers the whole twelve bars in a blues, and eight again in another style', async ({ page }) => {
    const errors = await openSight(page);
    const pickFocus = async (label: string) => {
      const now = await page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { focusLabel(): string }).focusLabel(), SCENE);
      await clickButton(page, SCENE, await reachButton(page, SCENE, `Focus: what the passages train: ${now}`));
      await expect.poll(async () => (await sceneButton(page, SCENE, label)) >= 0).toBe(true);
      await clickButton(page, SCENE, await sceneButton(page, SCENE, label));
    };
    const bars = () => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { passage: { chart: { bars: unknown[] } } }).passage.chart.bars.length, SCENE);
    await pickFocus('Blues, swung');
    await clickButton(page, SCENE, await reachButton(page, SCENE, BARS_TIP));
    if (process.env.SIGHT_PREVIEW) await page.screenshot({ path: `${process.env.SIGHT_PREVIEW}-bars.png` });
    await expect.poll(async () => (await sceneButton(page, SCENE, '12')) >= 0).toBe(true);
    await clickButton(page, SCENE, await sceneButton(page, SCENE, '12'));
    await expect.poll(bars).toBe(12);
    if (process.env.SIGHT_PREVIEW) await page.screenshot({ path: `${process.env.SIGHT_PREVIEW}-twelve.png` });
    await pickFocus('Cool jazz, swung');
    await expect.poll(bars).toBe(8);
    expectNoErrors(errors);
  });

  test('ft_1_49.AC3 the cover lies over the notes being played, and goes when the passage is over', async ({ page }) => {
    const errors = await openSight(page);
    await page.evaluate((key) => {
      (window.__game.scene.getScene(key) as unknown as View).cover = 'bar';
    }, SCENE);
    expect((await snap(page)).covers).toBe(0);
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => snap(page).then((x) => x.covers), { timeout: 15_000 }).toBeGreaterThan(0);
    await expect.poll(() => snap(page).then((x) => x.done), { timeout: 30_000 }).toBe(true);
    expect((await snap(page)).covers).toBe(0);
    expectNoErrors(errors);
  });

  test('ft_1_49.AC10 the first play of a piece from the book is its first sight, shown on the score screen and in its details; the next play is not', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await playWithKeys(page, [LITTLE_STEPS[0]!, 71, ...LITTLE_STEPS.slice(1)]);
    await toScoreScreen(page);
    const [right, notes] = [LITTLE_STEPS.length - 1, LITTLE_STEPS.length];
    expect(await keptPieces(page)).toMatchObject([{ piece: 'little-steps', right, notes }]);
    expect(await sceneTexts(page, 'results')).toContain(`${right}/${notes}`);
    if (process.env.SIGHT_PREVIEW) await page.screenshot({ path: `${process.env.SIGHT_PREVIEW}-score.png` });
    await clickButton(page, 'results', await bandAction(page, 'results', 0)); // Play again
    await waitForScene(page, 'practice');
    await playWithKeys(page, LITTLE_STEPS);
    await toScoreScreen(page);
    expect(await keptPieces(page)).toHaveLength(1);
    expect(await sceneTexts(page, 'results')).not.toContain(`${right}/${notes}`);
    await clickButton(page, 'results', await bandAction(page, 'results', 1)); // More pieces
    await waitForScene(page, 'menu');
    await openDetails(page, 'little-steps', 'stats');
    expect(await sceneTexts(page, 'results')).toContain(`${right}/${notes}`);
    if (process.env.SIGHT_PREVIEW) await page.screenshot({ path: `${process.env.SIGHT_PREVIEW}-details.png` });
    expectNoErrors(errors);
  });

  test('ft_1_49.AC10 on the strict clock a first sight has the pulse kept too', async ({ page }) => {
    const errors = await openGame(page);
    await page.evaluate(() => (window.__game.registry.get('context') as { profiles: { updatePlaySettings(s: object): Promise<boolean> } }).profiles.updatePlaySettings({ mode: 'tempo', tempoClock: 'strict', tempoStart: 'anyKey' }));
    await openPiece(page, 'Little Steps');
    const notes = await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playSession: { chart: { notes: { midi: number; tick: number }[] } } }).playSession.chart.notes.map(({ midi, tick }) => ({ midi, tick })));
    await page.evaluate(() => { window.__virtualDevice!.press(60); window.__virtualDevice!.release(60); }); // starts the count-in
    await playOnTheClock(page, 'practice', notes);
    await toScoreScreen(page);
    const sight = await page.evaluate(() => (window.__game.registry.get('context') as { profiles: { pieceSight(id: string): { notes: number; kept?: { beats: number; beatsKept: number } } | null } }).profiles.pieceSight('little-steps'));
    expect(sight).toMatchObject({ notes: LITTLE_STEPS.length });
    expect(sight!.kept!.beats).toBeGreaterThan(0);
    expect((await sceneTexts(page, 'results')).some((text) => /^\d+%$/.test(text))).toBe(true);
    if (process.env.SIGHT_PREVIEW) await page.screenshot({ path: `${process.env.SIGHT_PREVIEW}-strict.png` });
    expectNoErrors(errors);
  });

  for (const [how, button] of [['Listen', 'Listen'], ['the teacher at the piano', 'Teacher plays']] as const) {
    test(`ft_1_49.AC10 a piece heard by ${how} is no first sight, in a later visit either`, async ({ page }) => {
      const errors = await openGame(page);
      await openPiece(page, 'Little Steps');
      await clickButton(page, 'practice', await sceneButton(page, 'practice', button));
      const heard = () => page.evaluate(() => (window.__game.registry.get('context') as { profiles: { sightLog: { heard?: string[] } } }).profiles.sightLog.heard ?? []);
      await expect.poll(heard).toEqual(['little-steps']);
      await clickToolbar(page, 'back');
      await waitForScene(page, 'menu');
      await openPiece(page, 'Little Steps');
      await playWithKeys(page, LITTLE_STEPS);
      await toScoreScreen(page);
      expect(await keptPieces(page)).toEqual([]);
      expectNoErrors(errors);
    });
  }

  for (const names of [false, true]) {
    test(`ft_1_49.AC10 a first play that went by the settings after its first bar is ${names ? 'none when the notes had their names' : 'still the first sight'}`, async ({ page }) => {
      const errors = await openGame(page);
      await openPiece(page, 'Little Steps');
      const step = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playSession: { controller: { getState(): { stepIndex: number } } } }).playSession.controller.getState().stepIndex);
      if (names) await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { toggle(hint: string): void }).toggle('noteNames'));
      for (const midi of LITTLE_STEPS.slice(0, 6)) {
        await playWithVirtualPiano(page, [midi]);
        await page.waitForTimeout(150); // far enough apart that no key reads as one sent twice when the pass is picked up
      }
      await expect.poll(step).toBe(6);
      await openSettings(page);
      await clickToolbar(page, 'back');
      await waitForScene(page, 'practice');
      await expect.poll(step).toBe(6);
      await playWithVirtualPiano(page, LITTLE_STEPS.slice(6));
      await toScoreScreen(page);
      expect(await keptPieces(page)).toMatchObject(names ? [] : [{ piece: 'little-steps', right: LITTLE_STEPS.length, notes: LITTLE_STEPS.length }]);
      expectNoErrors(errors);
    });
  }

  test('ft_1_49.AC10 a play with a key lit is no first sight, with the light switched off before the end either', async ({ page }) => {
    const errors = await openGame(page);
    const light = (enabled: boolean) => page.evaluate((on) => window.__game.registry.get('context').profiles.updateKeyLights({ enabled: on, afterWrong: 0 }) as Promise<boolean>, enabled);
    await light(true);
    await openPiece(page, 'Little Steps');
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playSession: { keyWasLit: boolean } }).playSession.keyWasLit)).toBe(true);
    await light(false);
    await playWithKeys(page, LITTLE_STEPS);
    await toScoreScreen(page);
    expect(await keptPieces(page)).toEqual([]);
    expectNoErrors(errors);
  });
});
