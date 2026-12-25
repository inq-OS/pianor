// Covers ft_1_90.AC21, AC22, AC23 and AC24: what had no note before, a text, a bar to play from, an hour of the week, and the clock under the notes.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, letGameRun, openGame, openPiece, waitForScene } from './helpers';
import { call, choose, key, LOW, nav, shot } from './pianoKeys';

const names = async (page: Page, scene: string) => Object.values((await nav(page, scene)).on);
/** A letter by its group's note, then its own. */
async function write(page: Page, scene: string, text: string): Promise<void> {
  for (const letter of text) {
    if (letter !== ' ') await choose(page, scene, new RegExp(`${letter}.*`));
    await expect.poll(async () => (await nav(page, scene)).open).toBe(true);
    await choose(page, scene, letter === ' ' ? /^␣$/ : new RegExp(`^${letter}$`));
    await expect.poll(() => names(page, scene)).toContain('✓');
  }
}

test('ft_1_90.AC21 a new player writes the name by the piano, takes a letter back, and is done', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await page.evaluate(() => {
    window.__game.scene.stop('profiles');
    window.__game.scene.start('name', { title: 'Name', save: (_: unknown, name: string) => { (window as unknown as { __named: string }).__named = name; return Promise.resolve('taken'); }, back: () => undefined });
  });
  await waitForScene(page, 'name');
  const typed = () => page.evaluate(() => (window.__game.scene.getScene('name') as unknown as { typed: string }).typed);
  await call(page, 'name');
  await letGameRun(page, 3, 50);
  await shot(page, '60-name');
  await choose(page, 'name', /^ABCDEFGH$/);
  await expect.poll(() => names(page, 'name')).toEqual(Array.from('ABCDEFGH'));
  await letGameRun(page, 3, 50);
  await shot(page, '61-name-letters');
  // the lowest key goes back to the groups
  await key(page, LOW);
  await expect.poll(() => names(page, 'name')).toContain('⌫');
  await write(page, 'name', 'MIRR');
  await choose(page, 'name', /^⌫$/);
  await expect.poll(typed).toBe('MIR');
  await write(page, 'name', 'I');
  await choose(page, 'name', /^✓$/);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __named?: string }).__named)).toBe('MIRI');
  expectNoErrors(errors);
});

test('ft_1_90.AC21 a tune gets its title by the piano', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await openGame(page);
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('editor', {}); });
  await waitForScene(page, 'editor');
  await letGameRun(page, 5, 50);
  const title = () => page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { piece: { title: string } }).piece.title);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await call(page, 'editor');
  await choose(page, 'editor', /^Name of the piece$/);
  await expect.poll(() => names(page, 'editor')).toContain('ABCDEFGH');
  await letGameRun(page, 3, 50);
  await shot(page, '62-title');
  await write(page, 'editor', 'KE A');
  await expect.poll(title).toBe('Ke a');
  await choose(page, 'editor', /^✓$/);
  await expect.poll(() => page.evaluate(() => document.activeElement?.id)).not.toBe('editor-title');
  // done: the keys write notes again
  await expect.poll(async () => (await nav(page, 'editor')).open).toBe(false);
  expectNoErrors(errors);
});

test('ft_1_90.AC22 a bar chosen by its note starts the play there', async ({ page }) => {
  const errors = await openGame(page);
  await openPiece(page, 'Hot Cross Buns');
  await waitForScene(page, 'practice');
  await letGameRun(page, 5, 50);
  await call(page, 'practice');
  for (let i = 0; i < 3 && !(await names(page, 'practice')).includes('3'); i++) {
    const { page: at } = await nav(page, 'practice');
    await key(page, 96);
    await expect.poll(async () => (await nav(page, 'practice')).page).not.toBe(at);
  }
  await letGameRun(page, 3, 50);
  await shot(page, '63-bars');
  await choose(page, 'practice', /^3$/);
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: { section?: object } }).startData.section)).toMatchObject({ first: 2, from: true });
  expectNoErrors(errors);
});

test("ft_1_90.AC23 an hour of a character's week is set by its day's note and its own", async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  await page.evaluate(async () => {
    const { teacher, profiles } = window.__game.registry.get('context');
    await teacher.lock.check('pianor');
    window.__game.scene.stop('profile');
    window.__game.scene.start('teacherCast', { player: profiles.profile.id });
  });
  await waitForScene(page, 'teacherCast');
  await call(page, 'teacherCast');
  await choose(page, 'teacherCast', /^Hours$/);
  await letGameRun(page, 3, 50);
  await shot(page, '64-week');
  await choose(page, 'teacherCast', /^Tue$|^Tu$|^T$/);
  await expect.poll(() => names(page, 'teacherCast')).toHaveLength(8);
  await letGameRun(page, 3, 50);
  await shot(page, '65-hours');
  const hours = () => page.evaluate(() => Object.values((window.__game.scene.getScene('teacherCast') as unknown as { draft: { cast?: { characters?: Record<string, { hours?: unknown }> } } }).draft.cast?.characters ?? {})[0]?.hours);
  await choose(page, 'teacherCast', / 14$/);
  await expect.poll(async () => JSON.stringify(await hours())).toMatch(/\[\[0,14\],\[15,24\]\]/);
  // the next hour stands on the next key, on the same page
  await choose(page, 'teacherCast', / 15$/);
  await expect.poll(async () => JSON.stringify(await hours())).toMatch(/\[\[0,14\],\[16,24\]\]/);
  await key(page, LOW);
  await expect.poll(async () => (await names(page, 'teacherCast')).some((name) => / 14$/.test(name))).toBe(false);
  expectNoErrors(errors);
});

test('ft_1_90.AC24 the clock of a trainer stands still under the notes, and a passage at first sight that ran is another one after them', async ({ page }) => {
  const errors = await openGame(page);
  const now = (scene: string) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { playNow(): number }).playNow(), scene);
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('noteTrainer', {}); });
  await waitForScene(page, 'noteTrainer');
  await call(page, 'noteTrainer');
  await letGameRun(page, 3, 50);
  const stood = await now('noteTrainer');
  await page.waitForTimeout(1500);
  expect(await now('noteTrainer')).toBe(stood);
  await key(page, LOW);
  await expect.poll(async () => (await nav(page, 'noteTrainer')).open).toBe(false);
  expect(await now('noteTrainer') - stood).toBeLessThan(1500);
  // nor is it in the answer kept, in this visit or in the first answer of the next one
  const answersMs = () => page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { evidence: { tally: { times: number[] } } }).evidence.tally.times);
  await call(page, 'noteTrainer');
  await page.waitForTimeout(12_000);
  await key(page, LOW);
  for (const visit of [1, 2]) {
    await expect.poll(async () => (await nav(page, 'noteTrainer')).open).toBe(false);
    await page.waitForTimeout(400);
    await key(page, await page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { round: { target: number } }).round.target));
    await expect.poll(async () => (await answersMs()).length).toBe(1);
    const [ms] = await answersMs();
    expect(ms).toBeGreaterThan(0);
    expect(ms).toBeLessThan(12_000);
    await page.evaluate(() => { window.__game.scene.stop('noteTrainer'); });
    if (visit === 1) {
      await page.evaluate(() => { window.__game.scene.start('noteTrainer', {}); });
      await waitForScene(page, 'noteTrainer');
    }
  }
  await page.evaluate(() => { window.__game.scene.start('firstSight', {}); });
  await waitForScene(page, 'firstSight');
  await letGameRun(page, 5, 50);
  const run = () => page.evaluate(() => { const s = window.__game.scene.getScene('firstSight') as unknown as { passage: { seed: string }; session: { transport: { started: boolean } } }; return { seed: s.passage.seed, started: s.session.transport.started }; });
  const first = await run();
  await page.waitForTimeout(800);
  await key(page, 60);
  await expect.poll(async () => (await run()).started).toBe(true);
  await call(page, 'firstSight');
  await expect.poll(async () => (await run()).started).toBe(false);
  expect((await run()).seed).not.toBe(first.seed);
  expect(await page.evaluate(() => (window.__game.registry.get('context') as unknown as { profiles: { sightLog: { passages: unknown[] } } }).profiles.sightLog.passages.length)).toBe(0);
  await key(page, LOW);
  await expect.poll(async () => (await nav(page, 'firstSight')).open).toBe(false);
  expect((await run()).started).toBe(false);
  expectNoErrors(errors);
});

test("ft_1_90.AC21 a new piece's card has its own things on the notes first, the title among them, and Save asks for a missing title with the letters up", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await openGame(page);
  await page.evaluate(() => { window.__game.registry.get('context').flags.newPieceCard = true; window.__game.scene.stop('menu'); window.__game.scene.start('editor', {}); });
  await waitForScene(page, 'editor');
  await letGameRun(page, 5, 50);
  await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('editor-title');
  await call(page, 'editor');
  expect(await names(page, 'editor')).toContain('Start writing');
  await choose(page, 'editor', /^Name of the piece$/);
  await expect.poll(() => names(page, 'editor')).toContain('✓');
  await write(page, 'editor', 'AB');
  await choose(page, 'editor', /^⌫$/);
  await expect.poll(() => names(page, 'editor')).toContain('⌫');
  await choose(page, 'editor', /^⌫$/);
  await expect.poll(() => names(page, 'editor')).toContain('⌫');
  // done with no title: the card's things again
  await choose(page, 'editor', /^✓$/);
  await expect.poll(() => names(page, 'editor')).toContain('Start writing');
  await choose(page, 'editor', /^Start writing$/);
  await expect.poll(async () => (await nav(page, 'editor')).open).toBe(false);
  await key(page, 60);
  await page.waitForTimeout(400);
  await call(page, 'editor');
  await choose(page, 'editor', /^Save$/);
  await expect.poll(() => names(page, 'editor')).toContain('✓');
  await write(page, 'editor', 'A');
  expect(await page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { piece: { title: string } }).piece.title)).toBe('A');
  expectNoErrors(errors);
});
