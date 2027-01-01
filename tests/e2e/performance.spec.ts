// Covers ft_1_67.AC5 and AC9 (from the room's strip the Performance gate plays the whole piece after one bar of count-in; a run with
// one wrong note goes on and ends with its numbers and a bracket under that bar, counted at silver; its first medal's
// final barline then drops onto the piece's card in the book, rule 8) and the counts-from
// step on the settings bar (gold, silver, bronze) with the teacher's medal greyed over it (ft_1_67.AC4); a fast run steadily behind the clock ends clean (ft_1_67.AC10).
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, reachButton, sceneButton, sceneTexts, waitForScene, wonPrize } from './helpers';

const PIECE = 'little-steps';
const SHOTS = process.env.SHOT_DIR;
// the maintainer's screenshots are taken at twice the pixels; the run in CI keeps the usual page
if (SHOTS) test.use({ deviceScaleFactor: 2 });

/** From the main menu into the room of the first player, Pulse measured at the written tempo for the piece in hand. */
async function toRoom(page: Page, piece = PIECE, bpm = 70) {
  const errors = await openGame(page, '?device=virtual&learn=1', 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  await page.evaluate(({ piece: id, bpm }) => {
    const profiles = window.__game.registry.get('context').profiles;
    profiles.holdPiece(id);
    const pulse = { step: 0, streak: 0, streakMedals: [], recall: false, uneven: 0, lastDay: null, units: [], chunks: [], bpm };
    return profiles.saveLearnProgress(id, { ...profiles.learnProgressOf(id), pulse });
  }, { piece, bpm });
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('profile');
  });
  await waitForScene(page, 'profile');
  return errors;
}

async function press(page: Page, key: string, label: string): Promise<void> {
  await expect.poll(() => sceneButton(page, key, label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, key, await sceneButton(page, key, label));
}

/** The Performance run on the screen now, read from the scene's own fields. */
const look = (page: Page) => page.evaluate(() => {
  const scene = window.__game.scene.getScene('practice');
  const learn = scene.learn as { layer?: string; percent: number } | null;
  return {
    layer: learn?.layer ?? null, percent: learn?.percent ?? null, mode: scene.playSettings().mode as string,
    started: scene.transport?.started === true, countInBars: scene.transport?.countInBars as number | undefined,
    startSign: (scene.playSession.staffView?.startShown ?? null) as number | null,
    clicking: window.__game.registry.get('context').audio.metronome.running as boolean,
    uneven: (scene.playSession.staffView?.unevenShown ?? 0) as number,
    barline: (scene.playSession.performancePrizesShown?.barline.medal ?? null) as string | null,
  };
});

const kept = (page: Page, piece = PIECE) => page.evaluate((id) =>
  (window.__game.registry.get('context').profiles.learnProgressOf(id) as { performance?: { medal?: string; tests?: { medal: string | null; slips: number; bars: number[]; counts: boolean }[] } }).performance, piece);

/** Start the run with a key, then play every note at its time on the run's clock; `wrong` plays a semitone up at that note, every key `lag` ms late. */
async function playRun(page: Page, wrong: number, lag = 0): Promise<void> {
  await page.evaluate(() => { window.__virtualDevice!.press(48, 80); window.__virtualDevice!.release(48); });
  await expect.poll(async () => (await look(page)).started).toBe(true);
  await page.evaluate(async ({ wrong, lag }) => {
    const scene = window.__game.scene.getScene('practice');
    const clock = window.__game.registry.get('context').audio.clock as { toDomTime(songMs: number): number };
    const chart = scene.playSession.chart as { notes: { midi: number; tick: number; dur: number; tieNext?: boolean }[] };
    const transport = scene.transport as { timeOfTick(tick: number): number };
    const tied = (n: { midi: number; tick: number }) => chart.notes.some((m) => m.tieNext && m.midi === n.midi && m.tick + m.dur === n.tick);
    const notes = chart.notes.filter((n) => !tied(n)).sort((a, b) => a.tick - b.tick);
    for (const [i, note] of notes.entries()) {
      // the run's clock in DOM time, as a MIDI event is stamped: read again after the wait, since a busy machine's sound may stall
      const at = () => clock.toDomTime(transport.timeOfTick(note.tick) + lag);
      const wait = at() - performance.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      const midi = note.midi + (i === wrong ? 1 : 0);
      // let go at once, stamped with the press: a later stamp would come before a chord's next key
      const stamp = at();
      window.__virtualDevice!.press(midi, 80, stamp);
      window.__virtualDevice!.release(midi, stamp);
    }
  }, { wrong, lag });
}

const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

test('ft_1_67.AC5 ft_1_67.AC9 the Performance gate plays the whole piece after one bar of count-in; a wrong note goes on, the run ends with its numbers and the bar bracketed, at silver; the stage\'s first medal drops its barline onto the book card', async ({ page }) => {
  test.slow();
  const errors = await toRoom(page);
  // the room's strip pulls out the piece's map (its one lit gate is the next stage, Notes here); its Performance gate
  await press(page, 'profile', 'The piece\'s map');
  await waitForScene(page, 'pieceMap');
  await press(page, 'pieceMap', 'Performance');
  await waitForScene(page, 'practice');
  await expect.poll(async () => (await look(page)).layer).toBe('performance');
  expect(await look(page)).toMatchObject({ percent: 100, mode: 'tempo', countInBars: 1, started: false, startSign: 4 }); // the sign that any key starts the count of four (core_01.AC16)
  // the second note of bar 2 (G4) a semitone up: the run does not stop
  const run = playRun(page, 4);
  // one bar of click counts in, then the click is silent while the piece plays
  await expect.poll(async () => (await look(page)).clicking).toBe(true);
  expect((await look(page)).startSign).toBeNull();
  await expect.poll(async () => (await look(page)).clicking, { timeout: 10_000 }).toBe(false);
  await page.waitForTimeout(1500);
  await shot(page, 'performance-mid-run');
  await run;
  // its numbers by the staff (d312) and a bracket under the bar with the slip; one slip in 11 steps is silver, which counts by default
  await expect.poll(async () => (await kept(page))?.tests?.length ?? 0, { timeout: 15_000 }).toBe(1);
  expect((await kept(page))?.tests?.[0]).toMatchObject({ counts: true, medal: 'silver', slips: 1, bars: [1] });
  await waitForScene(page, 'practice');
  await expect.poll(async () => (await sceneTexts(page, 'practice')).some((text) => text.startsWith('10/11'))).toBe(true);
  await expect.poll(async () => (await look(page)).uneven).toBeGreaterThan(0);
  // the final barline in the prize column takes the stage's medal: one counted day is bronze (ft_1_67 rules 6, 8)
  await expect.poll(async () => (await look(page)).barline).toBe('bronze');
  await page.waitForTimeout(500);
  await shot(page, 'performance-run-end');
  // the stage's first medal (ft_1_67 rule 8): a key goes on to the book, where the final barline drops onto the piece's card
  await expect.poll(async () => page.evaluate(() => window.__game.scene.getScene('practice').learnedGoOn !== null)).toBe(true);
  // the barline has grown on the sheet, clear of the settings button above, and aside from the bar marked wrong
  await expect.poll(() => wonPrize(page)).toMatchObject({ still: true, onSheet: true, goOn: true });
  expect((await wonPrize(page))!.at.x).toBeLessThan(await page.evaluate(() => window.__game.scene.getScene('practice').scale.width * 0.3));
  await shot(page, 'performance-won');
  await page.evaluate(() => { window.__virtualDevice!.press(48, 80); window.__virtualDevice!.release(48); });
  await waitForScene(page, 'menu');
  const signs = () => page.evaluate(() => {
    const scene = window.__game.scene.getScene('menu') as unknown as { children: { list: { name: string; list?: { name: string }[] }[] } };
    return scene.children.list.flatMap((o) => [o, ...(o.list ?? [])]).map((o) => o.name).filter((n) => /^(clefFlight|barlinePrize)/.test(n));
  });
  await expect.poll(async () => (await signs()).filter((n) => n === 'barlinePrize:bronze'), { timeout: 5_000 }).toHaveLength(1);
  await expect.poll(signs, { timeout: 5_000 }).not.toContain('clefFlight');
  await shot(page, 'performance-book-card');
  expectNoErrors(errors);
});

test('ft_1_67.AC11 a run left halfway leaves the bars it finished in the practice log, each once', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = await toRoom(page);
  await press(page, 'profile', 'The piece\'s map');
  await waitForScene(page, 'pieceMap');
  await press(page, 'pieceMap', 'Performance');
  await waitForScene(page, 'practice');
  const run = playRun(page, -1).catch(() => undefined);
  const held = () => page.evaluate(() => (window.__game.scene.getScene('practice').heldBars as unknown[]).length);
  const logged = () => page.evaluate((id) => (window.__game.registry.get('context').profiles.practiceFor(id) as { bar: number }[]).map((b) => b.bar), PIECE);
  await expect.poll(held, { timeout: 20_000 }).toBeGreaterThanOrEqual(2);
  expect(await logged()).toEqual([]);
  const kept = await held();
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'practice'))).toBe(false);
  await expect.poll(async () => (await logged()).slice(0, kept)).toEqual([0, 1, 2, 3].slice(0, kept));
  expect(new Set(await logged()).size).toBe((await logged()).length);
  await run;
  expectNoErrors(errors);
});

for (const [side, lag] of [['behind', 75], ['ahead of', -75]] as const) test(`ft_1_67.AC10 a fast run steadily 75 ms ${side} the clock ends clean once it is over: no bracket, no wrong key, no late or missed note left in colour, gold`, async ({ page }) => {
  test.slow();
  const piece = 'chopin-fantaisie-impromptu-intro';
  const errors = await toRoom(page, piece, 168);
  await press(page, 'profile', 'The piece\'s map');
  await waitForScene(page, 'pieceMap');
  await press(page, 'pieceMap', 'Performance');
  await waitForScene(page, 'practice');
  await expect.poll(async () => (await look(page)).layer).toBe('performance');
  // its fast notes' windows reach 60 ms: judged live, each late key comes too late; an early one is early and no slip (core_01.AC17)
  await playRun(page, -1, lag);
  await expect.poll(async () => (await kept(page, piece))?.tests?.length ?? 0, { timeout: 15_000 }).toBe(1);
  const [live, last] = await page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice');
    const learn = scene.learn as { performance: { slips: number } };
    return [learn.performance.slips, (scene.playSession.stateNow as { noteProgress: string[] }).noteProgress] as const;
  });
  if (lag > 0) expect(live).toBeGreaterThan(20);
  else expect(live).toBe(0);
  expect(new Set(last)).toEqual(new Set(['correct']));
  expect(await page.evaluate(() => window.__game.scene.getScene('practice').playSession.wrongKey as unknown)).toBeNull();
  await shot(page, `performance-offset-end-${lag}`);
  // ft_1_67.AC11: the pass, the bars in the practice log and the notes in the practice record are the settled run's, each once
  await expect.poll(() => page.evaluate(async (id) => {
    const { profiles } = window.__game.registry.get('context');
    const scene = window.__game.scene.getScene('practice');
    const bars = (profiles.practiceFor(id) as { bar: number; notes: number; firstTry: number; at: string }[]);
    const pass = (profiles.profile.attempts as { result: { chartId: string; notes: number; firstTryCorrect: number } }[]).filter((a) => a.result.chartId === id);
    const items = (await profiles.practiceRecordOf()).items as Record<string, { days: Record<string, [asked: number, missed: number]> }>;
    return { all: scene.playSession.play.chart.bars.length === bars.length, clean: bars.every((b) => b.firstTry === b.notes), passes: pass.map((a) => a.result.firstTryCorrect === a.result.notes), notes: Object.keys(items).some((k) => k.startsWith('note:')), missed: Object.entries(items).filter(([k, item]) => k.startsWith('note:') && Object.values(item.days).some(([, missed]) => missed > 0)).length };
  }, piece), { timeout: 10_000 }).toEqual({ all: true, clean: true, passes: [true], notes: true, missed: 0 });
  expect((await kept(page, piece))?.tests?.[0]).toMatchObject({ counts: true, medal: 'gold', slips: 0, bars: [] });
  expectNoErrors(errors);
});

test('ft_1_67.AC4 the counts-from step on the settings bar; the teacher\'s medal greys it with the hat', async ({ page }) => {
  test.slow();
  const errors = await toRoom(page);
  await press(page, 'profile', 'The piece\'s map');
  await waitForScene(page, 'pieceMap');
  await press(page, 'pieceMap', 'Performance');
  await waitForScene(page, 'practice');
  const step = await reachButton(page, 'practice', 'Counts from');
  expect(step).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'practice', step);
  await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').profiles.learnSettings.performanceCounts as string | undefined)).toBe('bronze');
  await shot(page, 'performance-counts-step');
  // the teacher's medal holds over the student's: the step is greyed and shows the hat
  await page.evaluate(async () => {
    await window.__game.registry.get('context').profiles.updateLearnSettings({ teacherCounts: 'gold' });
    window.__game.scene.getScene('practice').redraw();
  });
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice').learn as { counting: { medal: string; byTeacher: boolean } }).counting)).toEqual({ medal: 'gold', byTeacher: true });
  await expect.poll(() => reachButton(page, 'practice', 'Counts from')).toBeGreaterThanOrEqual(0);
  await page.waitForTimeout(300);
  await shot(page, 'performance-counts-teacher');
  expectNoErrors(errors);
});
