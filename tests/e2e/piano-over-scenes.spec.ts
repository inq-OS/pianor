// Covers ft_1_90.AC12 and AC13: what is played over a scene (an exchange, the phrase book) and the last screens (a gate's choice, backing tracks) from the piano's own keys.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, clickButton, expectNoErrors, letGameRun, openFromStand, openGame, playWithVirtualPiano, sceneButton, waitForScene } from './helpers';
import { answerKeys, endPhrase, exchange, knoll, openExchange } from './exchanges';
import { call, choose, key, LOW, nav, shot } from './pianoKeys';

const paused = (page: Page, scene: string) => page.evaluate((k) => window.__game.scene.getScene(k).sys.isPaused(), scene);
const tap = (page: Page, midi: number) => page.evaluate((m) => { window.__virtualDevice!.press(m, 70); window.__virtualDevice!.release(m); }, midi);

test('ft_1_90.AC12 an exchange stops under the notes, the lowest key plays the same turn again, and its way out takes its note twice', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&actors=1');
  await openExchange(page);
  await expect.poll(async () => (await exchange(page))?.who ?? null).toBe('visitor');
  const { turn } = (await exchange(page))!;
  await call(page, knoll);
  await letGameRun(page, 3, 50);
  await shot(page, '20-exchange');
  expect(await paused(page, knoll)).toBe(true);
  expect((await exchange(page))!.who).toBeNull();
  // the way out, the speed of examples, and the "?" and the beetle as on every screen
  expect(Object.keys((await nav(page, knoll)).on)).toHaveLength(4);
  await key(page, LOW);
  await expect.poll(() => paused(page, knoll)).toBe(false);
  await expect.poll(async () => (await exchange(page))?.who ?? null).toBe('visitor');
  expect((await exchange(page))!.turn).toBe(turn);
  // stopped in the middle of the student's answer, nothing of it stands on the staff as the turn begins again
  await endPhrase(page);
  await expect.poll(async () => (await exchange(page))?.who ?? null).toBe('student');
  const played = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { exchange: { played: { noteProgress: string[] } | null } }).exchange.played?.noteProgress.some((note) => note !== 'pending') ?? false, knoll);
  await tap(page, (await answerKeys(page))[0]!);
  await expect.poll(played).toBe(true);
  await call(page, knoll);
  await key(page, LOW);
  await expect.poll(async () => (await exchange(page))?.who ?? null).toBe('student');
  expect(await played()).toBe(false);
  await call(page, knoll);
  await choose(page, knoll, /./);
  await shot(page, '24-exchange-again');
  await letGameRun(page, 3, 50);
  expect(await exchange(page)).not.toBeNull();
  await choose(page, knoll, /./);
  await expect.poll(() => exchange(page)).toBeNull();
  expect(await activeScenes(page)).toContain(knoll);
  expectNoErrors(errors);
});

test('ft_1_20.AC34 the speed of examples is set by the piano over a scene: its button and then the plus have notes, and the question comes again at that speed', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&actors=1', 'en');
  await openExchange(page);
  await expect.poll(async () => (await exchange(page))?.who ?? null).toBe('visitor');
  await call(page, knoll);
  await choose(page, knoll, /exampleSpeed/);
  // the bar is open, and its buttons have the notes now
  const names = async () => Object.values((await nav(page, knoll)).on).join();
  await expect.poll(names).toContain('+');
  await shot(page, '25-exchange-speed');
  await choose(page, knoll, /^\+$/);
  await expect.poll(names).toContain('+');
  // the lowest key puts the bar away, and then the notes
  await key(page, LOW);
  await expect.poll(names).not.toContain('+');
  if ((await nav(page, knoll)).open) await key(page, LOW);
  await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').profiles.exampleSpeed as number)).toBe(125);
  await expect.poll(async () => (await exchange(page))?.who ?? null).toBe('visitor');
  expectNoErrors(errors);
});

test('ft_1_90.AC12 a line that waits at the end goes on by any key of the piano, not by one pressed at once', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&actors=1');
  await openExchange(page);
  for (let turn = 0; turn < 3; turn++) {
    await expect.poll(async () => { const now = await exchange(page); return [now?.who, now?.turn]; }, { timeout: 15_000 }).toEqual(['visitor', turn]);
    await endPhrase(page);
    await expect.poll(async () => (await exchange(page))?.who).toBe('student');
    await playWithVirtualPiano(page, await answerKeys(page));
  }
  await expect.poll(async () => (await exchange(page))?.done).toBe('won');
  await tap(page, 60);
  await letGameRun(page, 3, 50);
  expect(await exchange(page)).not.toBeNull();
  await expect.poll(async () => { await tap(page, 60); return exchange(page); }, { intervals: [1500] }).toBeNull();
  expectNoErrors(errors);
});

test('ft_1_90.AC12 a tune in the phrase book is opened, and the book closed, by the piano', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&now=1998-11-20T12:00:00&wind=1');
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context'), id = profiles.profile.id;
    await profiles.saveWorld(id, { ...await profiles.worldOf(id), flags: ['met-puuvaim', 'known-puuvaim'], met: { puuvaim: { firstDay: '1998-11-10', lastDay: '1998-11-12', taught: ['both-hands'], taughtOn: { 'both-hands': '1998-11-12' }, tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
    window.__game.scene.stop('menu');
    window.__game.scene.start('knoll');
  });
  await waitForScene(page, knoll);
  await expect.poll(() => sceneButton(page, knoll, 'Backpack')).toBeGreaterThanOrEqual(0);
  const book = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { book: unknown }).book !== null, knoll);
  await call(page, knoll);
  await choose(page, knoll, /^Backpack$/);
  await expect.poll(async () => Object.values((await nav(page, knoll)).on)).toContain('Phrase book');
  await choose(page, knoll, /^Phrase book$/);
  await expect.poll(book).toBe(true);
  await expect.poll(async () => Object.values((await nav(page, knoll)).on)).toContain('puuvaim:both-hands');
  await letGameRun(page, 3, 50);
  await shot(page, '21-phrase-book');
  await key(page, LOW);
  await expect.poll(book).toBe(false);
  // the knoll's notes lie down again a moment after the book has closed
  await expect.poll(async () => Object.values((await nav(page, knoll)).on)).toContain('Backpack');
  await choose(page, knoll, /^Backpack$/);
  await expect.poll(async () => Object.values((await nav(page, knoll)).on)).toContain('Phrase book');
  await choose(page, knoll, /^Phrase book$/);
  await expect.poll(async () => Object.values((await nav(page, knoll)).on)).toContain('puuvaim:both-hands');
  await choose(page, knoll, /both-hands/);
  await waitForScene(page, 'practice');
  expectNoErrors(errors);
});

test('ft_1_90.AC13 the choice at a gate comes with its notes up when a note led there; the lowest key puts it away, and its other choice is played', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1', 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context'), id = 'lantern-waltz';
    profiles.holdPiece(id);
    await profiles.saveLearnProgress(id, { ...profiles.learnProgressOf(id), spots: [{ bar: 4, tick: 12 * 480, stage: 'pulse', count: 2 }] });
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap', { piece: id });
  });
  await waitForScene(page, 'pieceMap');
  await call(page, 'pieceMap');
  // the choice stops under its notes at once, so it is seen by them, not among the running screens; none while it is away
  const gateNotes = () => page.evaluate(() => Object.keys((window.__game.scene.getScene('gateChoice') as unknown as { pianoNavigator: { now: { on: object } } | null } | null)?.pianoNavigator?.now.on ?? {}));
  await choose(page, 'pieceMap', /^Pulse/);
  await expect.poll(gateNotes).toHaveLength(2);
  await letGameRun(page, 3, 50);
  await shot(page, '22-gate');
  await key(page, LOW);
  await expect.poll(() => activeScenes(page)).toContain('pieceMap');
  // the map has its notes up again
  await expect.poll(async () => Object.values((await nav(page, 'pieceMap')).on).join()).toContain('Pulse');
  await choose(page, 'pieceMap', /^Pulse/);
  await expect.poll(gateNotes).toHaveLength(2);
  await choose(page, 'gateChoice', /Play the stage again/);
  await waitForScene(page, 'practice');
  expectNoErrors(errors);
});

test('ft_1_90.AC13 the band of the backing tracks plays on under the notes, and hears no key of theirs', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  await openFromStand(page, 'Backing tracks: play along or make your own');
  await waitForScene(page, 'backing');
  const shown = () => page.evaluate(() => { const s = window.__game.scene.getScene('backing') as unknown as { playing: boolean; held: Set<number> }; return { playing: s.playing, held: s.held.size }; });
  await call(page, 'backing');
  await letGameRun(page, 3, 50);
  await shot(page, '23-backing');
  await choose(page, 'backing', /^Play/);
  await expect.poll(shown).toEqual({ playing: true, held: 0 });
  await call(page, 'backing');
  expect(await paused(page, 'backing')).toBe(false);
  expect(await shown()).toEqual({ playing: true, held: 0 });
  await key(page, LOW);
  await expect.poll(async () => (await nav(page, 'backing')).open).toBe(false);
  await tap(page, 60);
  expect((await shown()).playing).toBe(true);
  expectNoErrors(errors);
});

test('ft_1_90.AC12 a click in the very moment the notes come up leaves no screen standing still', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&actors=1');
  await openExchange(page);
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const d = window.__virtualDevice!;
    d.press(36, 70); d.press(38, 70); d.release(38); d.release(36);
    document.querySelector('canvas')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  });
  await letGameRun(page, 5, 50);
  expect(await paused(page, knoll)).toBe(false);
  expect((await nav(page, knoll)).open).toBe(false);
  expectNoErrors(errors);
});

test('ft_1_90.AC13 in the box of an ear session the notes are ticked by their own keys, and Start stands on the first page', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual');
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('earSession', { session: null }); });
  await waitForScene(page, 'earSession');
  const session = () => page.evaluate(() => (window.__game.scene.getScene('earSession') as unknown as { session: { notes: { midi: number }[]; quiz: boolean } }).session);
  await tap(page, 62);
  await expect.poll(async () => (await session()).notes.map((n) => n.midi)).toContain(62);
  const { notes, quiz } = await session();
  await call(page, 'earSession');
  expect(Object.values((await nav(page, 'earSession')).on)).toContain('Start');
  await letGameRun(page, 3, 50);
  await shot(page, '25-ear-box');
  await choose(page, 'earSession', /quiz/i);
  await expect.poll(async () => (await session()).quiz).toBe(!quiz);
  await expect.poll(async () => (await nav(page, 'earSession')).open).toBe(true);
  expect((await session()).notes).toEqual(notes);
  expectNoErrors(errors);
});
