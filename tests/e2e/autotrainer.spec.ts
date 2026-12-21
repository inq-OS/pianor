// Covers ft_1_35.AC2, ft_1_35.AC3, ft_1_35.AC6, ft_1_35.AC7, ft_1_35.AC9: the Tempo layer reached from the room's piece map and played.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, sceneButton, sceneTexts, waitForScene } from './helpers';

const PIECE = 'little-steps';
const SHOTS = process.env.SHOT_DIR;
// the maintainer's screenshots are taken at twice the pixels; the run in CI keeps the usual page
if (SHOTS) test.use({ deviceScaleFactor: 2 });

/** From the main menu into the room of the first player with `tempo` kept for the piece in hand (Pulse at the written tempo). */
async function toRoom(page: Page, tempo?: object) {
  const errors = await openGame(page, '?device=virtual&learn=1', 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  await page.evaluate(({ id, tempo }) => {
    const profiles = window.__game.registry.get('context').profiles;
    profiles.holdPiece(id);
    // the last counted Pulse run at the written tempo: the first pass is at 100% (ft_1_35 rule 3)
    // a run kept as today's (`lastDay: 'today'`) is no recall: the session goes on where it stood
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const kept = tempo && (tempo as { lastDay?: unknown }).lastDay === 'today' ? { ...tempo, lastDay: today } : tempo;
    const pulse = { step: 0, streak: 0, streakMedals: [], recall: false, uneven: 0, lastDay: null, units: [], chunks: [], bpm: 70 };
    return profiles.saveLearnProgress(id, { ...profiles.learnProgressOf(id), pulse, ...(kept ? { tempo: kept } : {}) });
  }, { id: PIECE, tempo });
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('profile');
  });
  await waitForScene(page, 'profile');
  return errors;
}

/** Press the button `label` in scene `key` once it is drawn. */
async function press(page: Page, key: string, label: string): Promise<void> {
  await expect.poll(() => sceneButton(page, key, label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, key, await sceneButton(page, key, label));
}

/** From the room: the piece's map, then its Tempo gate. */
async function openTempo(page: Page): Promise<void> {
  await press(page, 'profile', 'The piece\'s map');
  await waitForScene(page, 'pieceMap');
  await press(page, 'pieceMap', 'Tempo');
  await waitForScene(page, 'practice');
}

interface RunNow { layer: string | null; kind: string; firstBar: number; lastBar: number; percent: number; lane: boolean; quarterMs: number; keys: { midi: number; at: number }[] }

/** The Tempo run on the practice screen now: its kind, bars, tempo and keys (each at its written time in quarters). */
async function runNow(page: Page): Promise<RunNow> {
  return page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as {
      learn: { layer?: string; clickBpm: number; tempoRun: { kind: string; firstBar: number; lastBar: number; percent: number; lane: boolean }; chart: { notes: { tick: number; midi: number }[] } } | null;
    };
    const learn = scene.learn!;
    const keys = learn.chart.notes.slice().sort((a, b) => a.tick - b.tick).map((n) => ({ midi: n.midi, at: n.tick / 480 }));
    return { layer: learn.layer ?? null, ...learn.tempoRun, quarterMs: 60000 / learn.clickBpm, keys };
  });
}

/** Play keys through the virtual EZ-220 at their written times, each stamped with its meant moment; `wrongBefore` presses a key a semitone up first. */
async function playInTime(page: Page, run: RunNow, options: { wrongBefore?: number; upTo?: number } = {}): Promise<void> {
  const keys = run.keys.slice(0, options.upTo ?? run.keys.length);
  const times = keys.map((k) => (k.at - keys[0]!.at) * run.quarterMs);
  await page.evaluate(async ({ keys, times, wrongBefore }) => {
    const start = performance.now();
    for (const [i, key] of keys.entries()) {
      const wait = start + times[i]! - performance.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      const stamp = start + times[i]!;
      if (i === wrongBefore) {
        window.__virtualDevice!.press(key.midi + 1, 80, stamp - 1);
        window.__virtualDevice!.release(key.midi + 1);
      }
      window.__virtualDevice!.press(key.midi, 80, stamp);
      window.__virtualDevice!.release(key.midi);
    }
  }, { keys, times, wrongBefore: options.wrongBefore ?? -1 });
}

const tempoKept = (page: Page) => page.evaluate((id) =>
  (window.__game.registry.get('context').profiles.learnProgressOf(id) as { tempo?: { state: string; passes: number; pass: number; wonAt?: number; medal?: string; fix?: { bar: number; laps: number }; walk?: { percent: number; laps: number } } }).tempo, PIECE);
const totalXp = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.progress.totalXp as number);
/** The practice screen has started the next run after one that ended. */
const nextRun = (page: Page) => page.evaluate(() => {
  const scene = window.__game.scene.getScene('practice') as unknown as { afterLearnRun: boolean; leaving: boolean };
  return scene.afterLearnRun && !scene.leaving;
});
/** Mark the run on screen as seen, so `nextRun` waits for the one after it. */
const seen = (page: Page) => page.evaluate(() => {
  (window.__game.scene.getScene('practice') as unknown as { afterLearnRun: boolean }).afterLearnRun = false;
});
/** The marks over the bars now (d312): a fix lap's "↻2", a walk lap's "♩77▲ ↻3". */
const marksShown = (page: Page) => page.evaluate(() =>
  (window.__game.scene.getScene('practice') as unknown as { playSession: { staffView: { sectionMarksShown: string[] } | null } }).playSession.staffView?.sectionMarksShown ?? []);
const clicking = (page: Page) => page.evaluate(() => window.__game.registry.get('context').audio.metronome.running as boolean);
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

test('ft_1_35.AC9 ft_1_35.AC2 ft_1_35.AC7 the Tempo gate opens a pass with the click; an unbroken pass earns, a wrong key loops its bar and the pass goes on from it', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await toRoom(page);
  await openTempo(page);
  const pass = await runNow(page);
  expect(pass).toMatchObject({ layer: 'tempo', kind: 'pass', firstBar: 0, lastBar: 3, percent: 100, lane: false });
  // the click counts in and goes on at the pass tempo, written on the strip as a metronome mark
  await expect.poll(() => clicking(page)).toBe(true);
  await expect.poll(() => sceneTexts(page, 'practice')).toContain('♩ = 70');
  await shot(page, 'pass');
  const xp = await totalXp(page);
  await seen(page);
  await playInTime(page, pass);
  await expect.poll(() => nextRun(page), { timeout: 15_000 }).toBe(true);
  expect(await tempoKept(page)).toMatchObject({ state: 'pass', passes: 1, pass: 100 });
  await expect.poll(() => totalXp(page)).toBeGreaterThan(xp);
  // a wrong key in bar 2: once the right key is played the pass stops and that bar is looped with its landing note
  await seen(page);
  await playInTime(page, await runNow(page), { wrongBefore: 4, upTo: 5 });
  await expect.poll(() => nextRun(page), { timeout: 15_000 }).toBe(true);
  expect(await tempoKept(page)).toMatchObject({ state: 'fix', fix: { bar: 1, laps: 0 } });
  const fix = await runNow(page);
  expect(fix).toMatchObject({ kind: 'fix', firstBar: 1, lastBar: 1 });
  expect(fix.keys.map((k) => k.midi)).toEqual([67, 65, 65]); // bar 2 and the first note of bar 3
  await expect.poll(() => marksShown(page)).toContain('↻1');
  await shot(page, 'fix');
  // a restart of the screen between runs loses nothing (AC7)
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as { scene: { restart(data: object): void }; startData: object };
    scene.scene.restart({ ...scene.startData, learnNext: true });
  });
  await expect.poll(async () => (await runNow(page)).kind).toBe('fix');
  // two clean laps end the fix; the pass goes on from the bar that failed and earns no XP
  for (let lap = 0; lap < 2; lap++) {
    await seen(page);
    await playInTime(page, await runNow(page));
    await expect.poll(() => nextRun(page), { timeout: 15_000 }).toBe(true);
  }
  const resumed = await runNow(page);
  expect(resumed).toMatchObject({ kind: 'pass', firstBar: 1, lastBar: 3 });
  const before = await totalXp(page);
  await seen(page);
  await playInTime(page, resumed);
  await expect.poll(() => nextRun(page), { timeout: 15_000 }).toBe(true);
  expect(await tempoKept(page)).toMatchObject({ state: 'pass', passes: 2 });
  expect(await totalXp(page)).toBe(before);
  expectNoErrors(errors);
});

test('ft_1_35.AC3 a walk loops its bars with the click and the beat lane from its own tempo, the ramp\'s ▲ after a clean lap', async ({ page }) => {
  test.setTimeout(90_000);
  const walking = {
    held: [0, 0, 0, 0], streak: [0, 0, 0, 0], pass: 100, start: 100, sore: [], state: 'walk', current: { from: 1, bars: [true, false, false, null], fixed: [], walked: [1, 2], rushed: [] },
    walk: { firstBar: 1, lastBar: 2, percent: 80, laps: 0 }, passes: 0, bestHeld: 0, flat: 0, lastDay: 'today',
  };
  const errors = await toRoom(page, walking);
  await openTempo(page);
  const walk = await runNow(page);
  expect(walk).toMatchObject({ kind: 'walk', firstBar: 1, lastBar: 2, percent: 80, lane: true });
  expect(walk.keys.map((k) => k.midi)).toEqual([67, 65, 65, 64, 62, 60, 60]); // bars 2 and 3 and the first note of bar 4
  const lanes = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { laneLooks(): unknown[] }).laneLooks().length);
  expect(await lanes()).toBeGreaterThan(0);
  await expect.poll(() => clicking(page)).toBe(true);
  await expect.poll(() => marksShown(page)).toContain('♩56 ↻1');
  await seen(page);
  await playInTime(page, walk);
  await expect.poll(() => nextRun(page), { timeout: 20_000 }).toBe(true);
  expect(await tempoKept(page)).toMatchObject({ state: 'walk', walk: { percent: 85, laps: 1 } });
  await expect.poll(() => marksShown(page)).toContain('♩60▲ ↻2');
  await shot(page, 'walk');
  expectNoErrors(errors);
});

test('ft_1_35.AC6 the final pass: one bar of click counts in, then the click is silent; counted, it wins and the screen goes back to the map', async ({ page }) => {
  test.setTimeout(90_000);
  const final = { held: [100, 100, 100, 100], streak: [2, 2, 2, 2], pass: 100, start: 100, sore: [], state: 'final', current: { from: 0, bars: [null, null, null, null], fixed: [], walked: [], rushed: [] }, passes: 2, bestHeld: 4, flat: 0, lastDay: null };
  const errors = await toRoom(page, final);
  await openTempo(page);
  const run = await runNow(page);
  expect(run).toMatchObject({ kind: 'final', percent: 100 });
  // the count-in clicks one bar, then the click stops
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { tempoCount: number | null }).tempoCount)).toBe(4);
  await shot(page, 'final');
  await expect.poll(() => clicking(page), { timeout: 10_000 }).toBe(false);
  await playInTime(page, run);
  await expect.poll(async () => (await tempoKept(page))?.medal, { timeout: 15_000 }).toMatch(/gold|silver|bronze/);
  expect((await tempoKept(page))?.wonAt).toBe(100);
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { learnedGoOn: unknown }).learnedGoOn !== null), { timeout: 10_000 }).toBe(true);
  await page.evaluate(() => { window.__virtualDevice!.press(60, 80); window.__virtualDevice!.release(60); });
  await waitForScene(page, 'pieceMap');
  expectNoErrors(errors);
});
