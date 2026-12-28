// Covers ft_1_90.AC19 and AC20: more staves to choose on as the student reads more, and the teacher's choices for a player.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, letGameRun, openGame, sceneTexts, waitForScene } from './helpers';
import { call, choose, key, LOW, nav, shot } from './pianoKeys';

const profile = async (page: Page) => {
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
};
const learnHelp = async (page: Page) => {
  await page.evaluate(async () => {
    const { teacher, profiles } = window.__game.registry.get('context');
    await teacher.lock.check('pianor');
    window.__game.scene.stop('profile');
    window.__game.scene.start('teacherLearnHelp', { player: profiles.profile.id });
  });
  await waitForScene(page, 'teacherLearnHelp');
};
/** The button of this name on the teacher's page, by the mouse. */
const press = async (page: Page, label: string) => {
  const at = await page.evaluate((l) => (window.__game.scene.getScene('teacherLearnHelp') as unknown as { buttons: { options: { label: string } }[] }).buttons.findIndex((b) => b.options.label === l), label);
  await clickButton(page, 'teacherLearnHelp', at);
  await letGameRun(page, 2, 50);
};
/** The page's piano part, `presses` made there, and saved. */
const setPiano = async (page: Page, ...presses: string[]) => {
  await learnHelp(page);
  await expect(async () => {
    if (!(await sceneTexts(page, 'teacherLearnHelp')).includes('Choose by playing a note')) await press(page, 'Next');
    expect(await sceneTexts(page, 'teacherLearnHelp')).toContain('Choose by playing a note');
  }).toPass();
  // what the numbers mean has room on the page
  expect((await sceneTexts(page, 'teacherLearnHelp')).join(' ').replace(/\s+/g, ' ')).toContain('4: + low bass');
  for (const label of presses) await press(page, label);
  await shot(page, `61-learn-help-${presses.join('-')}`);
  await press(page, 'Save');
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('teacherLearnHelp') as unknown as { unsaved(): boolean }).unsaved())).toBe(false);
};
const room = async (page: Page) => {
  await page.evaluate(() => { window.__game.scene.stop('teacherLearnHelp'); window.__game.scene.start('profile'); });
  await waitForScene(page, 'profile');
  await letGameRun(page, 3, 50);
};
/** The student reads four notes of the bass staff well, by the note trainer's record. */
const readsBass = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  await profiles.keepAnswers([48, 50, 52, 53].flatMap((midi) => Array.from({ length: 6 }, () => ({ item: `note:${midi}`, firstTry: true, latencyMs: 1200 }))), false);
});
const keys = async (page: Page) => Object.keys((await nav(page, 'profile')).on).map(Number);
/** The staves met in the room, a call after a call: the lowest key of each first page. */
const met = async (page: Page, calls: number, name = '') => {
  const first: number[] = [];
  for (let i = 0; i < calls; i++) {
    await call(page, 'profile');
    await expect.poll(async () => (await keys(page)).length).toBeGreaterThan(0);
    await letGameRun(page, 3, 50);
    first.push((await keys(page))[0]!);
    if (name) await shot(page, `${name}-${first.at(-1)!}`);
    await key(page, LOW);
    await expect.poll(async () => (await nav(page, 'profile')).open).toBe(false);
  }
  return first.sort((a, b) => a - b);
};

test('ft_1_90.AC19 with four staves set the notes come on each in turn, and a thing is chosen on any of them', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await profile(page);
  await setPiano(page, '4');
  await room(page);
  expect(await met(page, 4, '62-staff')).toEqual([41, 48, 60, 67]);
  await call(page, 'profile');
  await choose(page, 'profile', /^Door$/);
  await waitForScene(page, 'keriMap');
  expectNoErrors(errors);
});

test('ft_1_90.AC19 the bass staff joins once the student reads its notes, and not before', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await profile(page);
  expect(await met(page, 2)).toEqual([60, 60]);
  await readsBass(page);
  await page.evaluate(() => { window.__game.scene.stop('profile'); window.__game.scene.start('profile'); });
  await letGameRun(page, 5, 50);
  expect(await met(page, 2)).toEqual([48, 60]);
  expectNoErrors(errors);
});

test('ft_1_90.AC19 the staves the student reads turn on the screens a note leads to as well', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await profile(page);
  await readsBass(page);
  await room(page);
  const lowest = async (scene: string) => {
    await expect.poll(async () => Object.keys((await nav(page, scene)).on).length).toBeGreaterThan(0);
    return Number(Object.keys((await nav(page, scene)).on)[0]);
  };
  await call(page, 'profile');
  const inRoom = await lowest('profile');
  // the door stands on the first page, so no turn of the page moves the staff
  await choose(page, 'profile', /^Door$/);
  await waitForScene(page, 'keriMap');
  expect([inRoom, await lowest('keriMap')].sort()).toEqual([48, 60]);
  expectNoErrors(errors);
});

test('ft_1_90.AC19 a step of the tempo pressed again and again keeps its key on the bass staff', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await profile(page);
  await readsBass(page);
  await page.evaluate(() => { window.__game.scene.stop('profile'); window.__game.scene.start('practice', { chartId: 'little-steps' }); });
  await waitForScene(page, 'practice');
  await letGameRun(page, 5, 50);
  const slower = async () => Number(Object.entries((await nav(page, 'practice')).on).find(([, name]) => name === '-')?.[0] ?? 0);
  // the staff that is not the first one
  for (let i = 0; i < 4; i++) {
    await call(page, 'practice');
    await choose(page, 'practice', /^\d+%$/);
    await expect.poll(slower).toBeGreaterThan(0);
    if ((await slower()) < 60) break;
    // the lowest key closes the tempo's bar, then puts the notes away
    await key(page, LOW);
    await expect.poll(async () => Object.values((await nav(page, 'practice')).on)).not.toContain('-');
    await key(page, LOW);
    await expect.poll(async () => (await nav(page, 'practice')).open).toBe(false);
  }
  const at = await slower();
  expect(at).toBeLessThan(60);
  for (let i = 0; i < 2; i++) {
    await key(page, at);
    await expect.poll(async () => (await nav(page, 'practice')).open).toBe(true);
    await expect.poll(slower).toBe(at);
  }
  expectNoErrors(errors);
});

test('ft_1_90.AC20 switched off by the teacher, the two lowest keys are music for this player', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await profile(page);
  await setPiano(page, 'No');
  await room(page);
  await page.waitForTimeout(800);
  await page.evaluate(() => { const d = window.__virtualDevice!; d.press(36, 70); d.press(38, 70); d.release(38); d.release(36); });
  await letGameRun(page, 5, 50);
  expect(await nav(page, 'profile')).toMatchObject({ open: false, hint: false });
  expectNoErrors(errors);
});
