// Covers ft_1_35.AC2, ft_1_35.AC3, ft_1_35.AC6, ft_1_35.AC7, ft_1_35.AC9: the Tempo layer reached from the room's piece map and played.
import { type Page } from '@playwright/test';
import type { TempoProbe } from '../../src/game/PracticeScene';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, expectNoErrors, openGame, openSettings, sceneButton, sceneTexts, waitForScene } from './helpers';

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

type Probe = TempoProbe;

/** The Tempo layer on the practice screen now, through the screen's test hook (`tempoProbe`). */
async function probe(page: Page): Promise<Probe> {
  return page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { tempoProbe(): Probe }).tempoProbe());
}

/** The Tempo run on the practice screen now: its kind, bars, tempo and keys (each at its written time in quarters). */
async function runNow(page: Page): Promise<Probe['run'] & Pick<Probe, 'quarterMs' | 'keys'>> {
  const p = await probe(page);
  return { ...p.run, quarterMs: p.quarterMs, keys: p.keys };
}

/** Play keys through the virtual EZ-220 at their written times, each stamped with its meant moment; `wrongBefore` presses a key a semitone up first; `late` moves each key (by index) that many ms later. */
async function playInTime(page: Page, run: { quarterMs: number; keys: { midi: number; at: number }[] }, options: { wrongBefore?: number; upTo?: number; late?: Record<number, number> } = {}): Promise<void> {
  const keys = run.keys.slice(0, options.upTo ?? run.keys.length);
  const times = keys.map((k, i) => (k.at - keys[0]!.at) * run.quarterMs + (options.late?.[i] ?? 0));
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
  (window.__game.registry.get('context').profiles.learnProgressOf(id) as { tempo?: { state: string; counted?: number; held: number[]; pass: number; wonAt?: number; medal?: string; fix?: { bar: number; laps: number }; walk?: { percent: number; laps: number } } }).tempo, PIECE);
const totalXp = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.progress.totalXp as number);
/** Play the run now with `options`, and wait until the screen has started the next run. */
async function playThrough(page: Page, options: Parameters<typeof playInTime>[2] = {}, timeout = 15_000): Promise<void> {
  const before = (await probe(page)).starts;
  await playInTime(page, await runNow(page), options);
  await expect.poll(async () => {
    const p = await probe(page);
    return p.starts > before && p.going;
  }, { timeout }).toBe(true);
}
/** The marks over the bars now (d312): a fix lap's "↻2", a walk lap's "♩77▲ ↻3". */
const marksShown = async (page: Page) => (await probe(page)).marks;
const clicking = (page: Page) => page.evaluate(() => window.__game.registry.get('context').audio.metronome.running as boolean);
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

test('ft_1_35.AC9 ft_1_35.AC2 ft_1_35.AC7 the Tempo gate opens a pass with the click; an unbroken pass earns, a wrong key loops its bar and the pass goes on from it', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await toRoom(page);
  await openTempo(page);
  const pass = await runNow(page);
  expect(pass).toMatchObject({ kind: 'pass', firstBar: 0, lastBar: 3, percent: 100, lane: false });
  // the click counts in and goes on at the pass tempo, written on the strip as a metronome mark
  await expect.poll(() => clicking(page)).toBe(true);
  await expect.poll(() => sceneTexts(page, 'practice')).toContain('♩ = 70');
  await shot(page, 'pass');
  const xp = await totalXp(page);
  await playThrough(page);
  expect(await tempoKept(page)).toMatchObject({ state: 'pass', counted: 1, pass: 100, held: [100, 100, 100, 100] });
  await expect.poll(() => totalXp(page)).toBeGreaterThan(xp);
  // the bars of the run in the prize column (ft_1_35 rule 13): the target's mark, not yet won
  expect((await probe(page)).prizeMark).toMatchObject({ bpm: 70, won: false });
  // a wrong key in bar 2: once the right key is played the pass stops and that bar is looped with its landing note
  await playThrough(page, { wrongBefore: 4, upTo: 5 });
  expect(await tempoKept(page)).toMatchObject({ state: 'fix', fix: { bar: 1, laps: 0 } });
  const fix = await runNow(page);
  expect(fix).toMatchObject({ kind: 'fix', firstBar: 1, lastBar: 1 });
  expect(fix.keys.map((k) => k.midi)).toEqual([67, 65, 65]); // bar 2 and the first note of bar 3
  // the lap's mark on its pill (the count-in counts in the play's blue)
  await expect.poll(() => marksShown(page)).toContain('↻1');
  await shot(page, 'fix');
  // back from the settings the screen starts again with no learnNext, and loses nothing (AC7)
  await openSettings(page);
  await clickToolbar(page, 'back');
  await waitForScene(page, 'practice');
  await expect.poll(async () => (await runNow(page)).kind).toBe('fix');
  expect(await tempoKept(page)).toMatchObject({ state: 'fix', fix: { bar: 1, laps: 0 } });
  // two clean laps end the fix; the pass goes on from the bar that failed and earns no XP
  for (let lap = 0; lap < 2; lap++) await playThrough(page);
  const resumed = await runNow(page);
  expect(resumed).toMatchObject({ kind: 'pass', firstBar: 1, lastBar: 3 });
  const before = await totalXp(page);
  await playThrough(page);
  // one wrong key in the pass is within the accuracy line: the second counted pass in a row at the target brings the final pass
  expect(await tempoKept(page)).toMatchObject({ state: 'final' });
  expect(await totalXp(page)).toBe(before);
  expectNoErrors(errors);
});

test('ft_1_35.AC3 a walk loops its bars with the click and the beat lane from its own tempo, the ramp\'s ▲ after a clean lap', async ({ page }) => {
  test.setTimeout(90_000);
  const walking = {
    held: [0, 0, 0, 0], pass: 100, start: 100, sore: [], state: 'walk', current: { from: 1, bars: [true, false, false, null], fixed: [], walked: [1, 2], rushed: [] },
    walk: { firstBar: 1, lastBar: 2, percent: 80, laps: 0 }, flat: 0, lastDay: 'today',
  };
  const errors = await toRoom(page, walking);
  await openTempo(page);
  const walk = await runNow(page);
  expect(walk).toMatchObject({ kind: 'walk', firstBar: 1, lastBar: 2, percent: 80, lane: true });
  expect(walk.keys.map((k) => k.midi)).toEqual([67, 65, 65, 64, 62, 60, 60]); // bars 2 and 3 and the first note of bar 4
  await expect.poll(() => clicking(page)).toBe(true);
  await expect.poll(() => marksShown(page)).toContain('♩56 ↻1');
  await playThrough(page, {}, 20_000);
  expect(await tempoKept(page)).toMatchObject({ state: 'walk', walk: { percent: 85, laps: 1 } });
  await expect.poll(() => marksShown(page)).toContain('♩60▲ ↻2');
  await shot(page, 'walk');
  expectNoErrors(errors);
});

const FINAL = { held: [100, 100, 100, 100], pass: 100, start: 100, sore: [], state: 'final', current: { from: 0, bars: [null, null, null, null], fixed: [], walked: [], rushed: [] }, flat: 0, lastDay: null };

test('ft_1_35.AC6 the final pass: one bar of click counts in, then the click is silent; counted, the won mark lifts and flies to the book, then the map', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = await toRoom(page, FINAL);
  await openTempo(page);
  const run = await runNow(page);
  expect(run).toMatchObject({ kind: 'final', percent: 100 });
  // the count-in clicks one bar, then the click stops and the struck metronome stands by the pass tempo
  await expect.poll(async () => (await probe(page)).counting).toBe(4);
  // while it counts, no struck metronome (read in one look, as the count may end at any moment)
  const counting = await probe(page);
  if (counting.counting !== null) expect(counting.clickOff).toBe(false);
  await expect.poll(() => clicking(page), { timeout: 10_000 }).toBe(false);
  await expect.poll(async () => (await probe(page)).clickOff, { timeout: 10_000 }).toBe(true);
  await shot(page, 'final');
  await playInTime(page, run);
  await expect.poll(async () => (await tempoKept(page))?.medal, { timeout: 15_000 }).toMatch(/gold|silver|bronze/);
  expect((await tempoKept(page))?.wonAt).toBe(100);
  // the counted final pass shows the won mark in the column, lifted for its flight into the book (d339: reached from the menu)
  await expect.poll(async () => (await probe(page)).waitsForKey, { timeout: 10_000 }).toBe(true);
  expect((await probe(page))).toMatchObject({ prizeMark: { bpm: 70, won: true }, flight: true });
  await page.waitForTimeout(800);
  await shot(page, 'prizes-won');
  await page.evaluate(() => { window.__virtualDevice!.press(60, 80); window.__virtualDevice!.release(60); });
  await waitForScene(page, 'menu');
  await waitForScene(page, 'pieceMap');
  expectNoErrors(errors);
});

test('ft_1_35.AC7 a won piece\'s failed final pass is followed by its pass with the click, also after a return from the settings', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = await toRoom(page, { ...FINAL, wonAt: 100, medal: 'gold' });
  await openTempo(page);
  expect((await runNow(page)).kind).toBe('final');
  // three keys well late from bar 2 on: their steps off the beat past the accuracy line, the final pass does not count
  await playThrough(page, { late: { 4: 600, 6: 600, 8: 600 } });
  expect(await tempoKept(page)).toMatchObject({ state: 'pass', clickFirst: true });
  expect(await runNow(page)).toMatchObject({ kind: 'pass', percent: 100 });
  await openSettings(page);
  await clickToolbar(page, 'back');
  await waitForScene(page, 'practice');
  await expect.poll(async () => (await runNow(page)).kind).toBe('pass');
  await expect.poll(() => clicking(page)).toBe(true);
  expectNoErrors(errors);
});
