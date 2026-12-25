// Covers ft_1_90.AC17: the teacher's and the admin's forms and the lists of close lines from the piano's own keys.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, clickButton, expectNoErrors, letGameRun, openGame, waitForScene } from './helpers';
import { call, choose, key, LOW, nav, shot } from './pianoKeys';

const start = async (page: Page, scene: string) => {
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  await page.evaluate(async (scene) => {
    const { teacher, profiles } = window.__game.registry.get('context');
    await teacher.lock.check('pianor');
    window.__game.scene.stop('profile');
    window.__game.scene.start(scene, { player: profiles.profile.id });
  }, scene);
  await waitForScene(page, scene);
};
const names = async (page: Page, scene: string) => Object.values((await nav(page, scene)).on);

test('ft_1_90.AC17 on a form the line is chosen, then its button, again and again; the lowest key goes back to the lines, and Save is chosen by its note', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await start(page, 'teacherCast');
  const needy = () => page.evaluate(() => Object.values((window.__game.scene.getScene('teacherCast') as unknown as { cast: { cast?: { characters?: Record<string, { neediness?: number }> } } | null }).cast?.cast?.characters ?? {}).map((c) => c.neediness));
  await call(page, 'teacherCast');
  await letGameRun(page, 3, 50);
  await shot(page, '50-form');
  await choose(page, 'teacherCast', /^-1 \| \+1$/);
  await expect.poll(() => names(page, 'teacherCast')).toEqual(['-1', '+1']);
  await letGameRun(page, 3, 50);
  await shot(page, '51-form-line');
  await choose(page, 'teacherCast', /^\+1$/);
  const [once] = await needy();
  await expect.poll(() => names(page, 'teacherCast')).toEqual(['-1', '+1']);
  await choose(page, 'teacherCast', /^\+1$/);
  await expect.poll(async () => (await needy())[0]).toBe(once! + 1);
  // at its end a number's key does nothing: it never turns into its neighbour's
  const up = Number(Object.entries((await nav(page, 'teacherCast')).on).find(([, name]) => name === '+1')![0]);
  for (let i = 0; i < 6; i++) await key(page, up);
  const most = (await needy())[0];
  await key(page, up);
  expect((await needy())[0]).toBe(most);
  await letGameRun(page, 3, 50);
  await shot(page, '53-form-end');
  // put away and called again, the notes stand on the lines
  const { width, height } = page.viewportSize()!;
  await page.mouse.click(0.7 * width, 0.85 * height);
  await expect.poll(async () => (await nav(page, 'teacherCast')).open).toBe(false);
  await call(page, 'teacherCast');
  await choose(page, 'teacherCast', /^-1 \| \+1$/);
  await key(page, LOW);
  await expect.poll(() => names(page, 'teacherCast')).toContain('Save');
  await choose(page, 'teacherCast', /^Save$/);
  await expect.poll(async () => (await names(page, 'teacherCast')).includes('Save')).toBe(false);
  // from the lines the lowest key leaves the page
  await key(page, LOW);
  await waitForScene(page, 'teacher');
  expectNoErrors(errors);
});

test('ft_1_90.AC17 a step that can go no further has no note, and its neighbour keeps its own', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await start(page, 'teacherKeyLights');
  await call(page, 'teacherKeyLights');
  await choose(page, 'teacherKeyLights', /^-1 \| \+1 \| Bar/);
  const on = async () => (await nav(page, 'teacherKeyLights')).on;
  await expect.poll(on).toEqual({ 64: '+1' });
  // the key of the step down, off now, does nothing
  await key(page, 60);
  await expect.poll(on).toEqual({ 64: '+1' });
  await key(page, 64);
  await expect.poll(on).toMatchObject({ 60: '-1', 64: '+1' });
  expectNoErrors(errors);
});

test('ft_1_90.AC17 the lines of a list have their notes one after another down the page', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await start(page, 'lessonBook');
  await call(page, 'lessonBook');
  await letGameRun(page, 3, 50);
  await shot(page, '52-lessons');
  expect((await names(page, 'lessonBook')).slice(0, 3)).toEqual(['Black keys in twos and threes', 'White key names', 'Octaves, high and low']);
  await choose(page, 'lessonBook', /^White key names$/);
  await waitForScene(page, 'lesson');
  expectNoErrors(errors);
});

test("ft_1_90.AC17 a press by the piano's notes keeps the teacher's pages open as a press of the mouse does", async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await start(page, 'teacherYoung');
  const left = () => page.evaluate(() => window.__game.registry.get('context').teacher.lock.unlockedFor());
  await call(page, 'teacherYoung');
  await page.waitForTimeout(1500);
  const before = await left();
  await choose(page, 'teacherYoung', /^No$/);
  await expect.poll(left).toBeGreaterThan(before);
  expect(await activeScenes(page)).toContain('teacherYoung');
  expectNoErrors(errors);
});
