// Covers ft_1_49.AC11, ft_1_49.AC12: the teacher asks First sight passages a day with a focus, the student finds them at the
// stand and in the trainer, and the teacher looks at the very passage that was read.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, expectNoErrors, openFromStand, openGame, playWithVirtualPiano, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';

const press = async (page: Page, scene: string, label: string) => clickButton(page, scene, await sceneButton(page, scene, label));
const shoot = async (page: Page, name: string) => {
  if (process.env.SIGHT_PREVIEW) await page.screenshot({ path: `${process.env.SIGHT_PREVIEW}-${name}.png` });
};
type Starts = { scene: { start(key: string, data?: object): void } };
/** The teacher's page for the player in play, past the password. */
const teacherPage = (page: Page) => page.evaluate(async () => {
  const context = window.__game.registry.get('context');
  await context.teacher.lock.check('pianor');
  (window.__game.scene.getScenes(true)[0] as unknown as Starts).scene.start('teacherSight', { player: context.profiles.profile.id });
});
type Trainer = { passage: { seed: string; chart: { notes: { midi: number }[] } }; focus: { kind: string; widest: number }; result: unknown; setFrame(change: object): void };
type Signed = { chart: { slurs?: unknown[]; directions?: unknown[] } };
const trainer = (page: Page) => page.evaluate(() => {
  const s = window.__game.scene.getScene('firstSight') as unknown as Trainer;
  return { notes: s.passage.chart.notes.map((n) => n.midi), kind: s.focus.kind, widest: s.focus.widest, done: s.result !== null };
});

for (const lang of ['en', 'et'] as const) {
  test(`preview: the teacher's First sight page with passages read (${lang})`, async ({ page }) => {
    test.skip(!process.env.SIGHT_PREVIEW, 'made on request');
    await openGame(page, '?device=virtual', lang, 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const focus = ['any', 'intervals-2', 'key-2s-chromatic', 'piece-little-steps', 'rhythm', 'staves', 'any', 'intervals-7', 'any'];
      const passages = Array.from({ length: 23 }, (_, i) => ({
        at: `2000-01-${10 + i % 9}T10:00:00.000Z`, day: `2000-01-${10 + i % 9}`, seed: `s${i}`, frame: { level: 1 + i % 5, bars: 4, bpm: 60, climb: 0 }, focus: focus[i % 9], level: 1 + i % 5, cover: 'none',
        notes: 14, rightOnTime: 14 - i % 6, beats: 16, beatsKept: 16 - i % 5, slips: 1, recovered: 1, xp: 5,
      }));
      await profiles.saveSight({ passages });
      const id = profiles.profile.id;
      await profiles.saveCurriculum(id, { ...(await profiles.curriculumOf(id)), sight: { focus: { kind: 'key', fifths: 2, chromatic: true }, perDay: 3 } });
    });
    await teacherPage(page);
    await waitForScene(page, 'teacherSight');
    await page.waitForTimeout(500);
    await shoot(page, `page-${lang}`);
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('teacherSight') as unknown as { listed: boolean; redraw(): void };
      scene.listed = true;
      scene.redraw();
    });
    await shoot(page, `list-${lang}`);
    await page.evaluate(() => { (window.__game.scene.getScenes(true)[0] as unknown as Starts).scene.start('teacher', { player: window.__game.registry.get('context').profiles.profile.id, view: 'setup' }); });
    await waitForScene(page, 'teacher');
    await page.waitForTimeout(500);
    await shoot(page, `setup-${lang}`);
  });
}

test('ft_1_49.AC11 ft_1_49.AC12 the teacher asks intervals up to 3 once a day; the student reads one, counted at the stand; the teacher looks at the very passage', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
  await waitForScene(page, 'profile');
  await teacherPage(page);
  await waitForScene(page, 'teacherSight');
  await expect.poll(() => sceneTexts(page, 'teacherSight')).toContain('Passages read');
  await shoot(page, 'none');
  await press(page, 'teacherSight', 'Passages read');
  await expect.poll(() => sceneTexts(page, 'teacherSight')).toContain('No passages read yet.');
  await clickToolbar(page, 'back');
  await press(page, 'teacherSight', '1');
  // the "3" of the intervals, not of the passages a day
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('teacherSight') as unknown as { change(change: object): void };
    scene.change({ focus: { kind: 'intervals', widest: 2 } });
  });
  await expect.poll(() => sceneTexts(page, 'teacherSight')).toContain('Not saved yet');
  await shoot(page, 'draft');
  await press(page, 'teacherSight', 'Save');
  await expect.poll(() => sceneTexts(page, 'teacherSight')).toContain('✓ Saved');
  await clickToolbar(page, 'back');
  await waitForScene(page, 'teacher');

  // the student: the count on the stand's picture, the trainer at the teacher's focus
  await page.evaluate(() => { (window.__game.scene.getScenes(true)[0] as unknown as Starts).scene.start('profile'); });
  await waitForScene(page, 'profile');
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { curriculum: { sight?: unknown } | null }).curriculum?.sight !== undefined)).toBe(true);
  if (process.env.SIGHT_PREVIEW) {
    await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { showStand(on: boolean): void }).showStand(true));
    await shoot(page, 'stand');
    await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { showStand(on: boolean): void }).showStand(false));
  }
  await openFromStand(page, 'First sight');
  await waitForScene(page, 'firstSight');
  await expect.poll(() => trainer(page)).toMatchObject({ kind: 'intervals', widest: 2 });
  await expect.poll(() => sceneTexts(page, 'firstSight')).toContain('0/1');
  await shoot(page, 'student');
  await page.evaluate(() => (window.__game.scene.getScene('firstSight') as unknown as Trainer).setFrame({ bars: 4, bpm: 144 }));
  // the passage is written once the frame settles, on the game's own clock: later on a busy machine
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('firstSight') as unknown as { settle: unknown }).settle)).toBeNull();
  const { notes } = await trainer(page);
  const signsOf = (key: string) => page.evaluate((k) => {
    const scene = window.__game.scene.getScene(k) as unknown as { passage?: Signed; shown?: { passage: Signed } };
    const { chart } = scene.shown?.passage ?? scene.passage!;
    return { slurs: chart.slurs ?? [], directions: chart.directions ?? [] };
  }, key);
  const signs = await signsOf('firstSight');
  await playWithVirtualPiano(page, [60]);
  await expect.poll(() => trainer(page).then((x) => x.done), { timeout: 30_000 }).toBe(true);
  await expect.poll(() => sceneTexts(page, 'firstSight')).toContain('1/1');
  await shoot(page, 'student-done');

  // the teacher again: the passage in the list, and on the staff note for note
  await teacherPage(page);
  await waitForScene(page, 'teacherSight');
  await expect.poll(() => sceneTexts(page, 'teacherSight')).toContain('Today 1/1');
  await press(page, 'teacherSight', 'Passages read');
  await shoot(page, 'read');
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('teacherSight') as unknown as { buttons: { options: { label: string }; press(): void }[] };
    scene.buttons.find((b) => b.options.label.includes('Intervals up to 3'))!.press();
  });
  const shown = () => page.evaluate(() => (window.__game.scene.getScene('teacherSight') as unknown as { shown: { passage: { chart: { notes: { midi: number }[] } } | null } | null }).shown?.passage?.chart.notes.map((n) => n.midi));
  await expect.poll(shown).toEqual(notes);
  // with the slurs and swells it was read with (core_21.AC48)
  expect(signs.slurs.length).toBeGreaterThan(0);
  expect(await signsOf('teacherSight')).toEqual(signs);
  await shoot(page, 'passage');
  await press(page, 'teacherSight', 'Listen');
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('teacherSight') as unknown as { listening: { isPlaying: boolean } | null }).listening?.isPlaying)).toBe(true);
  // Back leaves the passage for the list, and the playing stops
  await clickToolbar(page, 'back');
  await expect.poll(() => sceneTexts(page, 'teacherSight')).toContain('On time');
  expect(await page.evaluate(() => (window.__game.scene.getScene('teacherSight') as unknown as { listening: unknown }).listening)).toBeNull();
  expectNoErrors(errors);
});

test('ft_1_49.AC11 a task taken back leaves no count and no focus of it in the trainer', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
  await waitForScene(page, 'profile');
  const ask = (perDay: number | null) => page.evaluate(async (n) => {
    const { profiles } = window.__game.registry.get('context');
    const rest = { ...(await profiles.curriculumOf(profiles.profile.id)) };
    delete rest.sight;
    await profiles.saveCurriculum(profiles.profile.id, n === null ? rest : { ...rest, sight: { focus: { kind: 'intervals', widest: 2 }, perDay: n } });
    (window.__game.scene.getScenes(true)[0] as unknown as Starts).scene.start('firstSight');
  }, perDay);
  await ask(3);
  await expect.poll(() => sceneTexts(page, 'firstSight')).toContain('0/3');
  expect((await trainer(page)).kind).toBe('intervals');
  await page.evaluate(() => { (window.__game.scene.getScenes(true)[0] as unknown as Starts).scene.start('profile'); });
  await waitForScene(page, 'profile');
  await ask(null);
  await waitForScene(page, 'firstSight');
  await page.waitForTimeout(500);
  expect(await sceneTexts(page, 'firstSight')).not.toContain('0/3');
  expect((await trainer(page)).kind).toBe('any');
  expectNoErrors(errors);
});
