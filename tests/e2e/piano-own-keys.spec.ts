// Covers ft_1_90.AC26: the keys that call the notes up, go back and turn the page are chosen by pressing them, and hold in the room and in a piece.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, letGameRun, openGame, sceneTexts, waitForScene } from './helpers';
import { choose, key, nav, shot } from './pianoKeys';

const HELP = 'teacherLearnHelp';
const profile = async (page: Page) => {
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
};
/** The page of the keys on the teacher's Learn help. */
const keysPage = async (page: Page) => {
  await page.evaluate(async () => {
    const { teacher, profiles } = window.__game.registry.get('context');
    await teacher.lock.check('pianor');
    window.__game.scene.stop('profile');
    window.__game.scene.start('teacherLearnHelp', { player: profiles.profile.id });
  });
  await waitForScene(page, HELP);
  await expect(async () => {
    if (!(await sceneTexts(page, HELP)).includes('Notes up')) await press(page, 'Next');
    expect(await sceneTexts(page, HELP)).toContain('Notes up');
  }).toPass();
};
/** The `nth` button of this name on the teacher's page, by the mouse. */
const press = async (page: Page, label: string, nth = 0) => {
  const at = await page.evaluate(([l, n]) => (window.__game.scene.getScene('teacherLearnHelp') as unknown as { buttons: { options: { label: string } }[] }).buttons.flatMap((b, i) => (b.options.label === l ? [i] : []))[n]!, [label, nth] as const);
  await clickButton(page, HELP, at);
  await letGameRun(page, 2, 50);
};
/** Keys pressed together and let go. */
const together = async (page: Page, ...keys: number[]) => {
  await page.waitForTimeout(800);
  await page.evaluate((midis) => { const d = window.__virtualDevice!; for (const m of midis) d.press(m, 70); for (const m of midis) d.release(m); }, keys);
  await letGameRun(page, 3, 50);
};
const chosen = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('teacherLearnHelp') as unknown as { learnHelp: { navKeys?: unknown } }).learnHelp.navKeys);
const save = async (page: Page) => {
  await press(page, 'Save');
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('teacherLearnHelp') as unknown as { unsaved(): boolean }).unsaved())).toBe(false);
};
const room = async (page: Page) => {
  await page.evaluate(() => { window.__game.scene.stop('teacherLearnHelp'); window.__game.scene.start('profile'); });
  await waitForScene(page, 'profile');
  await letGameRun(page, 3, 50);
};
const isOpen = async (page: Page, scene: string) => (await nav(page, scene)).open;

test('ft_1_90.AC26 the lowest black keys are made the calling keys by pressing them, and another key goes back', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await profile(page);
  await keysPage(page);
  await shot(page, '80-keys-standard');
  await press(page, 'Change', 0);
  await page.evaluate(() => { window.__virtualDevice!.press(37, 70); window.__virtualDevice!.press(39, 70); });
  await letGameRun(page, 3, 50);
  await shot(page, '81-keys-listening');
  await page.evaluate(() => { window.__virtualDevice!.release(37); window.__virtualDevice!.release(39); });
  await expect.poll(() => chosen(page)).toEqual({ call: [37, 39] });
  await press(page, 'Change', 1);
  await together(page, 37);
  expect(await chosen(page)).toEqual({ call: [37, 39], back: 37 });
  await shot(page, '82-keys-black');
  // two keys cannot go back, and one in the middle cannot call: nothing changes
  await press(page, 'Change', 1);
  await together(page, 40, 41);
  expect(await sceneTexts(page, HELP)).toContain('Not these: one key only. Try again.');
  // it still listens: another line is asked instead
  await press(page, 'Change', 0);
  await together(page, 60, 64);
  await shot(page, '83-keys-refused');
  expect(await chosen(page)).toEqual({ call: [37, 39], back: 37 });
  await clickButton(page, HELP, await page.evaluate(() => (window.__game.scene.getScene('teacherLearnHelp') as unknown as { buttons: { options: { label: string } }[] }).buttons.findIndex((b) => b.options.label === 'Press…')));
  await save(page);

  await room(page);
  await together(page, 36, 38);
  expect(await isOpen(page, 'profile')).toBe(false);
  await together(page, 37, 39);
  await expect.poll(() => isOpen(page, 'profile')).toBe(true);
  await letGameRun(page, 3, 50);
  await shot(page, '84-room-black');
  await choose(page, 'profile', /^Door$/);
  await waitForScene(page, 'keriMap');
  await expect.poll(() => isOpen(page, 'keriMap')).toBe(true);
  await letGameRun(page, 3, 50);
  await key(page, 37);
  await waitForScene(page, 'profile');
  expectNoErrors(errors);
});

test('ft_1_90.AC26 the lowest and the highest key together call the notes up in a piece, and none of them is judged', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await profile(page);
  await keysPage(page);
  // chosen by the piano itself: the line's note, its box, the keys, and the notes come up again after them
  await together(page, 36, 38);
  await expect.poll(() => isOpen(page, HELP)).toBe(true);
  await choose(page, HELP, /Change/);
  await letGameRun(page, 3, 50);
  await choose(page, HELP, /^Change$/);
  await expect.poll(() => sceneTexts(page, HELP)).toContain('Press…');
  await together(page, 36, 96);
  await expect.poll(() => chosen(page)).toEqual({ call: [36, 96] });
  await expect.poll(() => isOpen(page, HELP)).toBe(true);
  await letGameRun(page, 3, 50);
  await shot(page, '85-keys-ends');
  await save(page);
  await page.evaluate(() => { window.__game.scene.stop('teacherLearnHelp'); window.__game.scene.start('practice', { chartId: 'little-steps' }); });
  await waitForScene(page, 'practice');
  await letGameRun(page, 5, 50);
  const practice = (p: Page) => p.evaluate(() => JSON.stringify((window.__game.scene.getScene('practice') as unknown as { playSession: { controller: { getState(): unknown } } }).playSession.controller.getState()));
  const before = await practice(page);
  await together(page, 36, 96);
  await expect.poll(() => isOpen(page, 'practice')).toBe(true);
  await letGameRun(page, 3, 50);
  await shot(page, '86-practice-ends');
  await key(page, 36);
  await expect.poll(() => isOpen(page, 'practice')).toBe(false);
  expect(await practice(page)).toEqual(before);
  expectNoErrors(errors);
});

test('ft_1_90.AC26 a chord the piece asks for is music though it is the call, and calls again where it is not asked for', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await profile(page);
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context');
    await profiles.setLearnSettingsOf(profiles.profile.id, { ...profiles.learnSettings, navKeys: { call: [36, 60] } });
    window.__game.scene.stop('profile');
    window.__game.scene.start('practice', { chartId: 'little-steps' });
  });
  await waitForScene(page, 'practice');
  await letGameRun(page, 5, 50);
// what a piece asks for, set by hand: no beginner's piece asks for these two together
  const asks = (keys: number[]) => page.evaluate((k) => {
    const context = window.__game.registry.get('context') as { awaited: (step: unknown) => void; asksByHand?: (step: unknown) => void };
    context.asksByHand ??= context.awaited;
    context.awaited = () => undefined;
    context.asksByHand({ keys: k, id: 'test', gapMs: 1000 });
  }, keys);
  await asks([36, 60]);
  await together(page, 36, 60);
  expect(await isOpen(page, 'practice')).toBe(false);
  await asks([72]);
  await together(page, 36, 60);
  await expect.poll(() => isOpen(page, 'practice')).toBe(true);
  expectNoErrors(errors);
});
