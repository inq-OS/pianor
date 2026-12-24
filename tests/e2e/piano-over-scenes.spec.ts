// Covers ft_1_90.AC12 and AC13: what is played over a scene (a tug, the phrase book) and the last screens (a gate's choice, backing tracks) from the piano's own keys.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, clickButton, expectNoErrors, letGameRun, openFromStand, openGame, sceneButton, waitForScene } from './helpers';
import { call, choose, key, LOW, nav, shot } from './pianoKeys';

const knoll = 'knoll';
interface Tug { who: string | null; turn: number; saying: string | null; closing: boolean }
const tug = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { tugState: Tug | null }).tugState, knoll);
const paused = (page: Page, scene: string) => page.evaluate((k) => window.__game.scene.getScene(k).sys.isPaused(), scene);
const tap = (page: Page, midi: number) => page.evaluate((m) => { window.__virtualDevice!.press(m, 70); window.__virtualDevice!.release(m); }, midi);

/** The oak spirit's tug over the knoll, his phrase learned (`ready`) or still to be practised first. */
async function openTug(page: Page, ready: boolean): Promise<void> {
  await page.evaluate(async (ready) => {
    const { profiles } = window.__game.registry.get('context'), id = profiles.profile.id;
    if (ready) await profiles.recordBarPlays([0, 1, 2].flatMap((n) => [3, 3, 3, 2, 4, 4, 5, 2].map((notes, bar) => ({ at: new Date(Date.now() - 30 + n * 10 + bar).toISOString(), pieceId: 'both-hands', bar, notes, firstTry: notes, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [] }))));
    await profiles.saveWorld(id, { ...await profiles.worldOf(id), flags: ['met-puuvaim', 'puuvaim-taught-said', 'known-puuvaim'], met: { puuvaim: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: ['both-hands'], tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
    window.__game.scene.stop('menu');
    window.__game.scene.start('knoll');
  }, ready);
  await waitForScene(page, knoll);
  await letGameRun(page, 3, 50);
  const scene = (call: 'talkTo' | 'chooseTug') => page.evaluate(([k, c]) => (window.__game.scene.getScene(k) as unknown as Record<string, (id: string) => unknown>)[c]!(c === 'talkTo' ? 'puuvaim' : 'tug'), [knoll, call] as const);
  await scene('talkTo');
  const showing = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkState: { showing: string } | null }).talkState?.showing ?? null, knoll);
  for (let i = 0; i < 12 && (await showing()) !== 'choices'; i++) await page.keyboard.press('Space');
  expect(await scene('chooseTug')).toBe(true);
  for (let i = 0; i < 6 && (await showing()) !== null; i++) await page.keyboard.press('Space');
  await expect.poll(async () => (await tug(page)) !== null).toBe(true);
}

test('ft_1_90.AC12 a tug stops under the notes, the lowest key plays the same turn again, and its way out takes its note twice', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&actors=1');
  await openTug(page, true);
  await expect.poll(async () => (await tug(page))?.who ?? null).not.toBeNull();
  const { turn } = (await tug(page))!;
  await call(page, knoll);
  await letGameRun(page, 3, 50);
  await shot(page, '20-tug');
  expect(await paused(page, knoll)).toBe(true);
  expect((await tug(page))!.who).toBeNull();
  expect(Object.keys((await nav(page, knoll)).on)).toHaveLength(1);
  await key(page, LOW);
  await expect.poll(() => paused(page, knoll)).toBe(false);
  await expect.poll(async () => (await tug(page))?.who ?? null).not.toBeNull();
  expect((await tug(page))!.turn).toBe(turn);
  await call(page, knoll);
  await choose(page, knoll, /./);
  await letGameRun(page, 3, 50);
  expect(await tug(page)).not.toBeNull();
  await choose(page, knoll, /./);
  await expect.poll(() => tug(page)).toBeNull();
  expect(await activeScenes(page)).toContain(knoll);
  expectNoErrors(errors);
});

test('ft_1_90.AC12 a line that waits at the end goes on by any key of the piano, not by one pressed at once', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&actors=1');
  await openTug(page, false);
  expect((await tug(page))!.closing).toBe(true);
  await tap(page, 60);
  await letGameRun(page, 3, 50);
  expect(await tug(page)).not.toBeNull();
  await expect.poll(async () => { await tap(page, 60); return tug(page); }, { intervals: [1500] }).toBeNull();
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
  await choose(page, 'pieceMap', /^Pulse/);
  await waitForScene(page, 'gateChoice');
  await expect.poll(async () => Object.keys((await nav(page, 'gateChoice')).on)).toHaveLength(2);
  await letGameRun(page, 3, 50);
  await shot(page, '22-gate');
  await key(page, LOW);
  await expect.poll(() => activeScenes(page)).not.toContain('gateChoice');
  // the map has its notes up again
  await choose(page, 'pieceMap', /^Pulse/);
  await expect.poll(async () => (await activeScenes(page)).join()).toContain('gateChoice');
  await expect.poll(async () => Object.keys((await nav(page, 'gateChoice')).on)).toHaveLength(2);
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
