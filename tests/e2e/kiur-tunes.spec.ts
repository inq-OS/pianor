// Covers ft_1_74.AC6 to ft_1_74.AC10: Kiur's placing round from the room to the levels, and the teacher's page for it.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, goToMainMenu, openGame, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';
import { TARGET_VIEW } from './targetView';

test.use({ viewport: TARGET_VIEW.viewport, deviceScaleFactor: 2 });

/** Where the pictures for the maintainer go, when asked for (`TUNES_SHOTS=<folder>`). */
const SHOTS = process.env.TUNES_SHOTS;
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

async function press(page: Page, key: string, label: string): Promise<void> {
  await expect.poll(() => sceneButton(page, key, label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, key, await sceneButton(page, key, label));
}

type Tunes = { now: { tune: { id: string; chart: { ppq: number; notes: { tick: number; midi: number }[] } } } | null; turning: boolean; run: { played: number; now: { state: { ms: number } } } };
const tune = (page: Page) => page.evaluate(() => {
  const scene = window.__game.scene.getScene('kiurTunes') as unknown as Tunes;
  return scene.now && !scene.turning ? { id: scene.now.tune.id, played: scene.run.played } : null;
});
const played = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('kiurTunes') as unknown as Tunes).run.played);
const placing = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.placing as { waiting?: true; when?: string; found?: Record<string, number>; last?: { tunes: number; rounds: number } });

/** The tune on the stand played at a quarter in 240 ms, with a wrong key before each right one when `wrong`. */
async function playTune(page: Page, wrong = false): Promise<void> {
  await expect.poll(() => tune(page), { timeout: 20_000 }).not.toBeNull();
  await page.evaluate(async (bad) => {
    const { chart } = (window.__game.scene.getScene('kiurTunes') as unknown as Tunes).now!.tune;
    const ticks = [...new Set(chart.notes.map((n) => n.tick))].sort((a, b) => a - b);
    const start = performance.now();
    // each key carries its meant moment, so a timer that fires late on a busy machine makes no key late
    const hit = (midi: number, at: number) => {
      window.__virtualDevice!.press(midi, 80, at);
      window.__virtualDevice!.release(midi);
    };
    for (const tick of ticks) {
      const at = start + (tick / chart.ppq) * 240;
      const wait = at - performance.now();
      if (wait > 0) await new Promise((done) => setTimeout(done, wait));
      const keys = chart.notes.filter((n) => n.tick === tick).map((n) => n.midi);
      if (bad) hit(keys[0]! + 6, at);
      keys.forEach((midi) => { hit(midi, at); });
    }
  }, wrong);
}

/** The first player, whose practice record says they met `notes` new notes today and read each at once, in the room. */
async function openRoomAsReader(page: Page): ReturnType<typeof openGame> {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  const tuvi = await profileButton(page, 'TUVI');
  await page.evaluate(async () => {
    type Profiles = { profiles: readonly { id: string; name: string }[]; switchTo(id: string): Promise<string>; keepAnswers(a: unknown[], drill: boolean): Promise<boolean> };
    const profiles = window.__game.registry.get('context').profiles as Profiles;
    await profiles.switchTo(profiles.profiles.find((p) => p.name === 'TUVI')!.id);
    await profiles.keepAnswers([53, 55, 57, 59, 60, 62, 64, 65, 67, 69].map((midi) => ({ item: `note:${midi}`, firstTry: true, latencyMs: 700 })), false);
  });
  await clickButton(page, 'profiles', tuvi);
  await waitForScene(page, 'profile');
  return errors;
}

const offerOpen = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { tunesOpen: boolean }).tunesOpen);

test('ft_1_74.AC6 ft_1_74.AC8 ft_1_74.AC9 Kiur offers a reader his tunes, they wait after Later, and the round ends with the levels it found', async ({ page }) => {
  test.slow();
  const errors = await openRoomAsReader(page);
  await expect.poll(() => offerOpen(page)).toBe(true);
  expect(await sceneTexts(page, 'profile')).toEqual(expect.arrayContaining(['I found some new tunes.', 'Shall we play a few?']));
  await shot(page, 'offer');
  await press(page, 'profile', 'Later');
  await expect.poll(() => offerOpen(page)).toBe(false);
  await expect.poll(async () => (await placing(page)).waiting).toBe(true);
  // they wait on Kiur's board
  await press(page, 'profile', 'Kiur');
  await expect.poll(() => sceneButton(page, 'profile', 'New tunes')).toBeGreaterThanOrEqual(0);
  await shot(page, 'board');
  await press(page, 'profile', 'New tunes');
  await waitForScene(page, 'kiurTunes');
  await expect.poll(() => tune(page), { timeout: 20_000 }).not.toBeNull();
  // the tune carries its slurs (core_21.AC48)
  expect(await page.evaluate(() => (window.__game.scene.getScene('kiurTunes') as unknown as { session: { layout: { slurs: unknown[] } } }).session.layout.slurs.length)).toBeGreaterThan(0);
  await shot(page, 'tune');
  // a page turned is turned back
  const first = (await tune(page))!.id;
  await press(page, 'kiurTunes', 'Next tune');
  await expect.poll(async () => (await tune(page))?.id, { timeout: 20_000 }).not.toBe(first);
  // a stray key, once the staff takes keys, does not make the page turned final
  await expect.poll(() => page.evaluate(() => {
    const scene = window.__game.scene.getScene('kiurTunes') as unknown as Tunes & { judged: unknown[] };
    const stray = scene.now!.tune.chart.notes[0]!.midi + 6;
    window.__virtualDevice!.press(stray, 80);
    window.__virtualDevice!.release(stray);
    return scene.judged.length;
  })).toBeGreaterThan(0);
  await press(page, 'kiurTunes', 'The tune before');
  await expect.poll(async () => (await tune(page))?.id, { timeout: 20_000 }).toBe(first);
  await playTune(page);
  await playTune(page);
  await playTune(page);
  await expect.poll(() => tune(page), { timeout: 20_000 }).not.toBeNull();
  await shot(page, 'tune-later');
  // no words or numbers of a score on the screen while playing (d312)
  expect((await sceneTexts(page, 'kiurTunes')).filter((text) => /\d|[a-z]{3}/i.test(text))).toEqual([]);
  // the time runs out: the tune begun is the last
  await page.evaluate(() => {
    const { run } = window.__game.scene.getScene('kiurTunes') as unknown as { run: { now: { state: { ms: number } } } };
    run.now = { ...run.now, state: { ...run.now.state, ms: 299_999 } };
  });
  await playTune(page);
  await expect.poll(async () => (await sceneTexts(page, 'kiurTunes')).includes('C4'), { timeout: 10_000 }).toBe(true);
  await shot(page, 'found');
  const after = await placing(page);
  expect(after.waiting).toBeUndefined();
  expect(after.last).toEqual(expect.objectContaining({ tunes: 4, rounds: 1 }));
  expect(after.found!['reading-c4']).toBeGreaterThanOrEqual(3);
  await press(page, 'kiurTunes', 'Close');
  await waitForScene(page, 'profile');
  await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { showCard(open: boolean): void }).showCard(true));
  await page.waitForTimeout(400);
  await shot(page, 'card');
  expectNoErrors(errors);
});

test('ft_1_79.AC7 tunes that found no level but raised a skill show it before the room', async ({ page }) => {
  test.slow();
  const errors = await openRoomAsReader(page);
  await press(page, 'profile', 'Play');
  await waitForScene(page, 'kiurTunes');
  await page.evaluate(() => (window.__game.registry.get('context') as { profiles: { addTrainerXp(skill: string, xp: number): Promise<unknown> } }).profiles.addTrainerXp('reading', 49.95));
  // a round that found no level: this reader's always finds some
  await page.evaluate(() => {
    const { run } = window.__game.scene.getScene('kiurTunes') as unknown as { run: { result(day: string): object } };
    const result = run.result.bind(run);
    run.result = (day) => ({ ...result(day), levels: {} });
  });
  await playTune(page);
  await expect.poll(() => played(page)).toBe(1);
  await page.keyboard.press('Escape');
  await expect.poll(() => sceneTexts(page, 'kiurTunes')).toContain('2');
  expect((await placing(page)).found ?? {}).toEqual({});
  await page.screenshot({ path: 'test-results/skills-risen-tunes.png' });
  await page.keyboard.press('Space');
  await waitForScene(page, 'profile');
  expectNoErrors(errors);
});

test('ft_1_74.AC8 leaving early shows what was found so far, and a second time leads to the room', async ({ page }) => {
  test.slow();
  const errors = await openRoomAsReader(page);
  await press(page, 'profile', 'Play');
  await waitForScene(page, 'kiurTunes');
  for (let n = 1; n <= 3; n++) {
    await playTune(page);
    await expect.poll(() => played(page)).toBe(n);
  }
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await sceneTexts(page, 'kiurTunes')).includes('C4'), { timeout: 10_000 }).toBe(true);
  await page.keyboard.press('Space');
  await waitForScene(page, 'profile');
  const after = await placing(page);
  expect(after.last).toEqual(expect.objectContaining({ tunes: 3, rounds: 0 }));
  expect(after.found!['reading-c4']).toBeGreaterThanOrEqual(3);
  // the tunes still wait with Kiur, to go on
  expect(after.waiting).toBe(true);
  expectNoErrors(errors);
});

test('ft_1_74.AC3 ft_1_74.AC8 a student who reads nothing is back in the room after two or three tunes, with nothing said of it', async ({ page }) => {
  test.slow();
  const errors = await openRoomAsReader(page);
  await press(page, 'profile', 'Play');
  await waitForScene(page, 'kiurTunes');
  for (let n = 1; n <= 3; n++) {
    await playTune(page, true);
    await expect.poll(() => played(page)).toBe(n);
    // the next tune or the room, however slowly the page turns on a busy machine
    const inRoom = () => page.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'profile'));
    await expect.poll(async () => (await inRoom()) || (await tune(page)) !== null, { timeout: 20_000 }).toBe(true);
    if (await inRoom()) break;
  }
  await waitForScene(page, 'profile');
  const after = await placing(page);
  expect(after.found).toBeUndefined();
  expect(after.waiting).toBeUndefined();
  // he does not ask again
  await page.waitForTimeout(1000);
  expect(await offerOpen(page)).toBe(false);
  expectNoErrors(errors);
});

test('ft_1_74.AC10 the teacher takes the found levels back, puts them back before saving, and sets when the tunes come', async ({ page }) => {
  const errors = await openGame(page);
  const id = await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context') as { profiles: { profile: { id: string }; keepPlacing(id: string, round: unknown): Promise<boolean> } };
    await profiles.keepPlacing(profiles.profile.id, { day: '2000-01-01', ms: 300_000, tunes: 13, over: true, more: false, levels: { 'reading-c4': 7, 'reading-c3': 5, 'reading-g4': 2, 'reading-c5': 5, values: 8, intervals: 5 } });
    return profiles.profile.id;
  });
  await goToMainMenu(page);
  await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
  await press(page, 'teacher', 'Starting levels');
  await waitForScene(page, 'teacherStartLevels');
  await expect.poll(async () => (await sceneTexts(page, 'teacherStartLevels')).join(' ').replace(/\s+/g, ' ')).toContain('C4: 7 C3: 5 G4: 2 C5: 5');
  await shot(page, 'teacher');
  const saved = () => page.evaluate((player) => window.__game.registry.get('context').profiles.placingOf(player) as Promise<{ placing: { when?: string; found?: unknown } }>, id);
  await press(page, 'teacherStartLevels', 'Remove these levels');
  await expect.poll(() => sceneTexts(page, 'teacherStartLevels')).toContain('Not saved yet');
  await press(page, 'teacherStartLevels', 'Keep them');
  await expect.poll(() => sceneTexts(page, 'teacherStartLevels')).not.toContain('Not saved yet');
  await press(page, 'teacherStartLevels', 'Next visit');
  await press(page, 'teacherStartLevels', 'Remove these levels');
  await shot(page, 'teacher-draft');
  expect((await saved()).placing.found).toBeDefined();
  await press(page, 'teacherStartLevels', 'Save');
  await expect.poll(async () => (await saved()).placing.when).toBe('next');
  expect((await saved()).placing.found).toBeUndefined();
  await expect.poll(() => sceneTexts(page, 'teacherStartLevels')).toContain('No found levels.');
  expectNoErrors(errors);
});
