import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';

/**
 * This week, the first of the teacher's three pages (ft_1_26.AC12): the pieces played in the last seven days with each bar
 * coloured by how it went, the pieces set and not played, and the way from a piece to its worst bars and to practising them.
 */

type Shown = { player: string; view: string; week: { rows: { piece: string; days: number; bars: (string | null)[]; missed: unknown[]; due: string | null }[]; days: number } | null };
const shown = (page: Page) => page.evaluate(() => {
  const { player, view, week } = window.__game.scene.getScene('teacher') as unknown as Shown;
  return { player, view, week };
});

/** Player `name` played Little Steps today and yesterday (its second bar badly) and a long piece today, and has a third piece set. */
async function practised(page: Page, name: string) {
  await clickButton(page, 'profiles', await profileButton(page, name));
  await waitForScene(page, 'profile');
  await page.evaluate(async () => {
    const { profiles, pieces } = window.__game.registry.get('context');
    const day = 86_400_000, now = Date.now();
    const bar = (pieceId: string, n: number, firstTry: number, ago: number) => ({
      at: new Date(now - ago + n * 1000).toISOString(), pieceId, bar: n, notes: 4, firstTry, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [],
    });
    const long = pieces.find('czerny-op599-02').chart.bars.length as number;
    await profiles.recordBarPlays([
      ...[0, 1, 2, 3].map((n) => bar('little-steps', n, n === 1 ? 1 : 4, day)),
      ...[0, 1, 2].map((n) => bar('little-steps', n, n === 1 ? 1 : 4, 60_000)),
      ...Array.from({ length: long }, (_, n) => bar('czerny-op599-02', n, n === 5 ? 2 : 4, 40_000)),
    ]);
    await profiles.saveCurriculum(profiles.profile.id, { base: 85, calendar: [], pieces: [{ piece: 'little-steps', deadline: '2000-01-06', priority: 5 }, { piece: 'breeze-run', deadline: '2000-01-09', priority: 5 }] });
  });
}

/** From the main menu through the gate to the teacher's screen. */
async function toTeacher(page: Page) {
  await page.evaluate(() => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string): void } }).scene.start('profiles'); });
  await waitForScene(page, 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
  await expect.poll(async () => (await shown(page)).week).not.toBeNull();
}

const pieceButton = (page: Page, title: string) =>
  page.evaluate((text) => (window.__game.scene.getScene('teacher').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label.startsWith(text)), title);

const shoot = async (page: Page, name: string) => {
  if (process.env.PREVIEW_DIR) await page.screenshot({ path: `${process.env.PREVIEW_DIR}/${name}.png` });
};

test.describe('the teacher\'s This week page (ft_1_26.AC12)', () => {
  test('ft_1_26.AC12 the hat opens on what was played this week, each bar by how it went, and the pieces set and not played', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await practised(page, 'TUVI');
    await toTeacher(page);
    const { view, week } = await shown(page);
    expect(view).toBe('week');
    expect(week!.rows.map((r) => [r.piece, r.days, r.due])).toEqual([['little-steps', 2, '2000-01-06'], ['czerny-op599-02', 1, null], ['breeze-run', 0, '2000-01-09']]);
    expect(week!.rows[0]!.bars.slice(0, 4)).toEqual(['right', 'often', 'right', 'right']);
    expect(week!.rows[1]!.missed).toEqual([{ first: 5, last: 5 }]);
    const texts = await sceneTexts(page, 'teacher');
    expect(texts).toEqual(expect.arrayContaining(['bars', 'days', 'due', 'right first time', 'missed', 'missed often', 'not played', 'worst bars', '6 Jan']));
    expect(texts.some((text) => text.startsWith('2 of 7 days'))).toBe(true);
    await shoot(page, 'week-1');
    await clickButton(page, 'teacher', await pieceButton(page, 'Homework'));
    await expect.poll(async () => (await shown(page)).view).toBe('homework');
    await expect.poll(async () => (await sceneTexts(page, 'teacher')).includes('prio')).toBe(true);
    await shoot(page, 'week-2-homework');
    await clickButton(page, 'teacher', await pieceButton(page, 'Settings'));
    await expect.poll(async () => (await shown(page)).view).toBe('setup');
    await expect.poll(async () => (await sceneTexts(page, 'teacher')).join(' ')).toContain('Who visits');
    await shoot(page, 'week-3-setup');
    // the password's page comes back to the page its button stands on
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Password'));
    await waitForScene(page, 'teacherPassword');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'teacher');
    expect(await shown(page)).toMatchObject({ view: 'setup', player: await page.evaluate(() => window.__game.registry.get('context').profiles.profile.id) });
    // a page of the player's comes back to the page of hers it was opened from
    await clickButton(page, 'teacher', await pieceButton(page, 'Learn help'));
    await waitForScene(page, 'teacherLearnHelp');
    await clickButton(page, 'teacherLearnHelp', await sceneButton(page, 'teacherLearnHelp', 'Back'));
    await waitForScene(page, 'teacher');
    expect((await shown(page)).view).toBe('setup');
    expectNoErrors(errors);
  });

  test('ft_1_26.AC12 a piece opens on its worst bars, also of a player who is not the active one, and Practice opens as that player', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await practised(page, 'TUVI');
    // another player is the active one when the teacher comes
    await page.evaluate(() => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string): void } }).scene.start('profiles'); });
    await waitForScene(page, 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'VINT'));
    await waitForScene(page, 'profile');
    await toTeacher(page);
    expect((await shown(page)).week!.rows).toEqual([]);
    expect(await sceneTexts(page, 'teacher')).toContain('Nothing played in the last 7 days.');
    await clickButton(page, 'teacher', await pieceButton(page, 'TUVI'));
    await expect.poll(async () => (await shown(page)).week?.rows.length).toBe(3);
    await clickButton(page, 'teacher', await pieceButton(page, 'Little Steps'));
    await waitForScene(page, 'analyze');
    await expect.poll(() => sceneTexts(page, 'analyze')).toEqual(expect.arrayContaining(['TUVI: Little Steps', 'Bar 2']));
    await shoot(page, 'week-4-analyze');
    // Back is the teacher's page; the active player is still the other one
    await clickButton(page, 'analyze', await sceneButton(page, 'analyze', 'Back'));
    await waitForScene(page, 'teacher');
    expect(await shown(page)).toMatchObject({ view: 'week' });
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.profile.name)).toBe('VINT');
    await expect.poll(async () => pieceButton(page, 'Little Steps')).toBeGreaterThan(-1);
    await clickButton(page, 'teacher', await pieceButton(page, 'Little Steps'));
    await waitForScene(page, 'analyze');
    const practise = () => page.evaluate(() => (window.__game.scene.getScene('analyze').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label.startsWith('Practice')));
    await expect.poll(practise).toBeGreaterThan(-1);
    await clickButton(page, 'analyze', await practise());
    await waitForScene(page, 'practice');
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.profile.name)).toBe('TUVI');
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: object }).startData)).toMatchObject({ chartId: 'little-steps', section: { first: 1, last: 1 } });
    expectNoErrors(errors);
  });

  for (const last of ['VINT', 'TUVI']) test(`ft_1_26.AC12 a player with a password is practised only through it, on the bars proposed, ${last === 'TUVI' ? 'also when opened last' : 'when another was opened last'}`, async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await practised(page, 'TUVI');
    const tuvi = await page.evaluate(async (opened) => {
      const { profiles, profileLocks } = window.__game.registry.get('context');
      const id: string = profiles.profile.id;
      await profileLocks.setPassword(id, '', 'secret77', 'secret77');
      await profiles.switchTo(profiles.profiles.find((p: { name: string }) => p.name === opened).id);
      await window.__game.registry.get('context').teacher.lock.check('pianor');
      return id;
    }, last);
    await page.evaluate((id) => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: object): void } }).scene.start('analyze', { chartId: 'little-steps', teacher: id }); }, tuvi);
    await waitForScene(page, 'analyze');
    const practise = () => page.evaluate(() => (window.__game.scene.getScene('analyze').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label.startsWith('Practice')));
    await expect.poll(practise).toBeGreaterThan(-1);
    await clickButton(page, 'analyze', await practise());
    await waitForScene(page, 'profileGate');
    const active = () => page.evaluate(() => window.__game.registry.get('context').profiles.profile.name);
    expect(await active()).toBe(last);
    await page.keyboard.type('secret77');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'practice');
    expect(await active()).toBe('TUVI');
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: object }).startData)).toMatchObject({ chartId: 'little-steps', section: { first: 1, last: 1 } });
    expectNoErrors(errors);
  });
});
