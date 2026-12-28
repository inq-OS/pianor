// Covers ft_1_90.AC14 and AC15: the piece book, the bubble's options, the bars of a section and the circle of fifths from the piano's own keys.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { call, choose, key, LOW, nav, shot } from './pianoKeys';
import { activeScenes, bookTool, clickButton, expectNoErrors, letGameRun, openGame, openPiece, waitForScene } from './helpers';

const names = async (page: Page, scene: string) => Object.values((await nav(page, scene)).on);
const marking = (page: Page) => page.evaluate(() => {
  const s = window.__game.scene.getScene('practice') as unknown as { picking: string | null; startData: { section?: { first: number; last: number } }; sys: { isPaused(): boolean } };
  return { picking: s.picking, section: s.startData.section ?? null, paused: s.sys.isPaused() };
});

test('ft_1_90.AC14 the first page of notes in the piece book holds the pieces and the turn of the page, and a piece is opened by its note', async ({ page }) => {
  const errors = await openGame(page);
  await waitForScene(page, 'menu');
  await letGameRun(page, 4, 50);
  const book = () => page.evaluate(() => { const s = window.__game.scene.getScene('menu') as unknown as { page: number; pieceButtons: { labelText: string }[] }; return { page: s.page, pieces: s.pieceButtons.map((b) => b.labelText) }; });
  const first = await book();
  await call(page, 'menu');
  await letGameRun(page, 3, 50);
  await shot(page, '30-book');
  const shown = await names(page, 'menu');
  expect(shown).toContain('Next');
  expect(shown.filter((name) => first.pieces.includes(name))).toHaveLength(7);
  await choose(page, 'menu', /^Next$/);
  await expect.poll(async () => (await book()).page).toBe(1);
  await expect.poll(async () => (await names(page, 'menu')).includes((await book()).pieces[0]!)).toBe(true);
  const piece = (await book()).pieces[0]!;
  await key(page, Number(Object.entries((await nav(page, 'menu')).on).find(([, name]) => name === piece)![0]));
  await expect.poll(async () => (await activeScenes(page)).includes('menu')).toBe(false);
  expectNoErrors(errors);
});

test('ft_1_90.AC14 the first page of notes in the songs list holds the songs, not the tools of the shut drawer, and a song is opened by its note', async ({ page }) => {
  const errors = await openGame(page);
  await clickButton(page, 'menu', await bookTool(page, 'Songs'));
  await waitForScene(page, 'songs');
  await letGameRun(page, 4, 50);
  await call(page, 'songs');
  await letGameRun(page, 3, 50);
  const songs = await page.evaluate(() => (window.__game.scene.getScene('songs') as unknown as { pieceButtons: { labelText: string }[] }).pieceButtons.map((b) => b.labelText).filter((name) => name !== '+ New song'));
  const shown = await names(page, 'songs');
  expect(shown.filter((name) => songs.includes(name))).toHaveLength(Math.min(7, songs.length));
  expect(shown).not.toContain('Add a song from a file');
  await choose(page, 'songs', new RegExp(`^${songs[0]!}$`));
  await waitForScene(page, 'song');
  expectNoErrors(errors);
});

test('ft_1_90.AC15 a section is marked from the bubble by the notes on its bars, and the lowest key gives the marking up', async ({ page }) => {
  const errors = await openGame(page);
  await openPiece(page, 'Hot Cross Buns');
  await waitForScene(page, 'practice');
  await letGameRun(page, 5, 50);
  await call(page, 'practice');
  await choose(page, 'practice', /^more/i);
  await expect.poll(() => names(page, 'practice')).toContain('Section');
  await letGameRun(page, 3, 50);
  await shot(page, '31-bubble');
  await choose(page, 'practice', /^Section$/);
  await expect.poll(async () => (await names(page, 'practice')).slice(0, 4)).toEqual(['1', '2', '3', '4']);
  expect((await marking(page)).picking).toBe('first');
  await key(page, LOW);
  await expect.poll(async () => (await marking(page)).picking).toBeNull();
  await expect.poll(() => names(page, 'practice')).toContain('100%');
  await choose(page, 'practice', /^more/i);
  await expect.poll(() => names(page, 'practice')).toContain('Section');
  await choose(page, 'practice', /^Section$/);
  await expect.poll(() => names(page, 'practice')).toContain('2');
  await choose(page, 'practice', /^2$/);
  await expect.poll(async () => (await marking(page)).picking).toBe('last');
  await expect.poll(() => names(page, 'practice')).toContain('3');
  // a key held shows the part it would make
  const at = Number(Object.entries((await nav(page, 'practice')).on).find(([, name]) => name === '3')![0]);
  await page.waitForTimeout(300);
  await page.evaluate((m) => window.__virtualDevice!.press(m, 70), at);
  await letGameRun(page, 4, 50);
  await shot(page, '32-section');
  await page.evaluate((m) => window.__virtualDevice!.release(m), at);
  await expect.poll(() => marking(page)).toEqual({ picking: null, section: { first: 1, last: 2, marked: true }, paused: false });
  expectNoErrors(errors);
});

test('ft_1_90.AC15 the page is turned while a section is marked: the bars further on have their notes at once', async ({ page }) => {
  const errors = await openGame(page);
  await openPiece(page, 'Hot Cross Buns');
  await waitForScene(page, 'practice');
  await letGameRun(page, 5, 50);
  await call(page, 'practice');
  await choose(page, 'practice', /^more/i);
  await expect.poll(() => names(page, 'practice')).toContain('Section');
  await choose(page, 'practice', /^Section$/);
  await expect.poll(() => names(page, 'practice')).toContain('1');
  const before = await names(page, 'practice');
  await choose(page, 'practice', /^Next page$/);
  await expect.poll(async () => (await names(page, 'practice')).filter((name) => /^\d+$/.test(name) && !before.includes(name)).length).toBeGreaterThan(1);
  await letGameRun(page, 3, 50);
  await shot(page, '34-section-next');
  expectNoErrors(errors);
});

test('ft_1_90.AC15 in Tempo mode a marking left by its notes is not lost: the run waits until it is given up', async ({ page }) => {
  const errors = await openGame(page);
  await page.evaluate(() => window.__game.registry.get('context').profiles.updatePlaySettings({ mode: 'tempo' }));
  await openPiece(page, 'Hot Cross Buns');
  await waitForScene(page, 'practice');
  await letGameRun(page, 5, 50);
  await call(page, 'practice');
  await choose(page, 'practice', /^more/i);
  await expect.poll(() => names(page, 'practice')).toContain('Section');
  await choose(page, 'practice', /^Section$/);
  await expect.poll(() => names(page, 'practice')).toContain('1');
  // three keys that stand on nothing put the notes away
  await page.waitForTimeout(300);
  for (const midi of [41, 43, 45]) await page.evaluate((m) => { window.__virtualDevice!.press(m, 70); window.__virtualDevice!.release(m); }, midi);
  await expect.poll(async () => (await nav(page, 'practice')).open).toBe(false);
  await letGameRun(page, 5, 50);
  expect(await marking(page)).toEqual({ picking: 'first', section: null, paused: false });
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await marking(page)).picking).toBeNull();
  const waits = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playWaits: boolean }).playWaits);
  await expect.poll(waits).toBe(false);
  expectNoErrors(errors);
});

test('ft_1_90.AC15 on the circle of fifths a played key still chooses a key, and the notes turn the chords on and close it', async ({ page }) => {
  const errors = await openGame(page);
  await openPiece(page, 'Hot Cross Buns');
  await waitForScene(page, 'practice');
  await letGameRun(page, 5, 50);
  await call(page, 'practice');
  await choose(page, 'practice', /^more/i);
  await expect.poll(() => names(page, 'practice')).toContain('Circle of fifths');
  await choose(page, 'practice', /circle/i);
  await waitForScene(page, 'circle');
  const circle = () => page.evaluate(() => { const s = window.__game.scene.getScene('circle') as unknown as { selectedKey: { fifths: number; mode: string }; chordView: boolean }; return { ...s.selectedKey, chords: s.chordView }; });
  await letGameRun(page, 5, 50);
  await key(page, 67);
  await expect.poll(circle).toEqual({ fifths: 1, mode: 'major', chords: false });
  await call(page, 'circle');
  await letGameRun(page, 3, 50);
  await shot(page, '33-circle');
  expect((await circle()).fifths).toBe(1);
  await choose(page, 'circle', /minor/);
  await expect.poll(circle).toEqual({ fifths: 1, mode: 'minor', chords: false });
  await call(page, 'circle');
  await choose(page, 'circle', /^Chords$/);
  await expect.poll(async () => (await circle()).chords).toBe(true);
  await call(page, 'circle');
  await choose(page, 'circle', /^Close$/);
  await expect.poll(async () => (await activeScenes(page)).includes('circle')).toBe(false);
  await expect.poll(async () => (await marking(page)).paused).toBe(false);
  expectNoErrors(errors);
});
