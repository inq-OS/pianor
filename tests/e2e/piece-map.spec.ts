// Covers ft_1_62.AC4, ft_1_62.AC5, ft_1_62.AC6, ft_1_62.AC7, ft_1_62.AC8, ft_1_64.AC7.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, expectNoErrors, openGame, openPiece, sceneButton, sceneTexts, showMenuPageWith, waitForScene } from './helpers';

/** From the main menu into the room of the first player, with learning on, as the student comes in. */
async function toRoom(page: Page) {
  const errors = await openGame(page, '?device=virtual&learn=1', 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  return errors;
}

const inHand = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.chosenInHand as string | undefined);
/** Press the button `label` in scene `key` once it is drawn (the room reads the piece in hand a moment after it opens). */
async function press(page: Page, key: string, label: string): Promise<void> {
  await expect.poll(() => sceneButton(page, key, label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, key, await sceneButton(page, key, label));
}
/** The practice screen is learning bar by bar. */
const learning = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { learn: unknown }).learn !== null);

test('ft_1_62.AC5 ft_1_62.AC4 the room\'s empty sheet opens Kiur\'s Learn book, and the piece learned becomes the piece in hand', async ({ page }) => {
  const errors = await toRoom(page);
  expect(await inHand(page)).toBeUndefined();
  await press(page, 'profile', 'Pick a piece to learn');
  await waitForScene(page, 'menu');
  expect(await sceneTexts(page, 'menu')).toContain('Learn with Kiur');
  await openPiece(page, 'Little Steps');
  expect(await learning(page)).toBe(true);
  await expect.poll(() => inHand(page)).toBe('little-steps');
  expectNoErrors(errors);
});

test('ft_1_62.AC6 ft_1_62.AC7 the strip\'s lit gate starts learning and comes back to the room; the strip opens the map, whose gate comes back to the map', async ({ page }) => {
  const errors = await toRoom(page);
  await page.evaluate(() => window.__game.registry.get('context').profiles.holdPiece('little-steps'));
  // the room drawn again reads the piece in hand
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('profile');
  });
  await waitForScene(page, 'profile');
  await expect.poll(() => sceneTexts(page, 'profile')).toContain('Little Steps');
  // the lit gate: one press into learning, Back to the room
  await press(page, 'profile', 'Notes');
  await waitForScene(page, 'practice');
  expect(await learning(page)).toBe(true);
  await clickToolbar(page, 'back');
  await waitForScene(page, 'profile');
  // the strip elsewhere: the map; a gate there into learning, Back to the map, Back on the map to the room
  await press(page, 'profile', 'The piece\'s map');
  await waitForScene(page, 'pieceMap');
  await expect.poll(() => sceneTexts(page, 'pieceMap')).toEqual(expect.arrayContaining(['Little Steps', 'Notes', '0/4']));
  await press(page, 'pieceMap', 'Notes');
  await waitForScene(page, 'practice');
  expect(await learning(page)).toBe(true);
  await clickToolbar(page, 'back');
  await waitForScene(page, 'pieceMap');
  await clickToolbar(page, 'back');
  await waitForScene(page, 'profile');
  expectNoErrors(errors);
});

test('ft_1_62.AC8 the map\'s swap makes the piece picked the piece in hand and shows its map', async ({ page }) => {
  const errors = await toRoom(page);
  await page.evaluate(() => window.__game.registry.get('context').profiles.holdPiece('little-steps'));
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap');
  });
  await waitForScene(page, 'pieceMap');
  await press(page, 'pieceMap', 'Another piece');
  await waitForScene(page, 'menu');
  expect(await sceneTexts(page, 'menu')).toContain('Your piece in hand');
  await clickButton(page, 'menu', await showMenuPageWith(page, 'Both Hands'));
  await waitForScene(page, 'pieceMap');
  await expect.poll(() => inHand(page)).toBe('both-hands');
  await expect.poll(() => sceneTexts(page, 'pieceMap')).toContain('Both Hands');
  expectNoErrors(errors);
});

/** The Pulse run on the practice screen now: the bars it holds and its keys to play, each with its written time in quarters. */
async function pulseKeys(page: Page): Promise<{ layer: string | null; first: number; keys: { midi: number; at: number }[] }> {
  return page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as {
      learn: { layer?: string; run: { firstBar: number }; chart: { notes: { tick: number; midi: number; track: string }[]; tracks: { id: string; role: string }[] } } | null;
    };
    const learn = scene.learn;
    if (!learn) return { layer: null, first: -1, keys: [] };
    const play = new Set(learn.chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
    const keys = learn.chart.notes.filter((n) => play.has(n.track)).sort((a, b) => a.tick - b.tick).map((n) => ({ midi: n.midi, at: n.tick / 480 }));
    return { layer: learn.layer ?? 'notes', first: learn.run.firstBar, keys };
  });
}

/**
 * Play keys through the virtual EZ-220 at their written times, a quarter `quarterMs` long, timed in the page itself so the
 * gaps hold to a few milliseconds. `stretch` gives a key's gap a factor (uneven playing); `wrongBefore` presses a wrong key
 * (a semitone up) just before the key with that index.
 */
async function playInTime(page: Page, keys: { midi: number; at: number }[], quarterMs: number, options: { stretch?: (i: number) => number; wrongBefore?: number } = {}): Promise<void> {
  const times: number[] = [];
  let t = 0;
  for (const [i, key] of keys.entries()) {
    if (i > 0) t += (key.at - keys[i - 1]!.at) * quarterMs * (options.stretch?.(i) ?? 1);
    times.push(t);
  }
  await page.evaluate(async ({ keys, times, wrongBefore }) => {
    const start = performance.now();
    for (const [i, key] of keys.entries()) {
      const wait = start + times[i]! - performance.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      if (i === wrongBefore) {
        window.__virtualDevice!.press(key.midi + 1, 80);
        window.__virtualDevice!.release(key.midi + 1);
      }
      window.__virtualDevice!.press(key.midi, 80);
      window.__virtualDevice!.release(key.midi);
    }
  }, { keys, times, wrongBefore: options.wrongBefore ?? -1 });
}

const pulseProgress = (page: Page) =>
  page.evaluate(() => (window.__game.registry.get('context').profiles.learnProgressOf('little-steps') as { pulse?: { units: (string | null)[]; uneven: number; streak: number } }).pulse);
/** The uneven bars marked under the staff now (ft_1_64 rule 12). */
const unevenShown = (page: Page) => page.evaluate(() =>
  (window.__game.scene.getScene('practice') as unknown as { playSession: { staffView: { unevenShown: number } | null } }).playSession.staffView?.unevenShown ?? 0);
/** The practice screen has started the next run after one that ended. */
const nextRun = (page: Page) => page.evaluate(() => {
  const scene = window.__game.scene.getScene('practice') as unknown as { afterLearnRun: boolean; leaving: boolean };
  return scene.afterLearnRun && !scene.leaving;
});

test('ft_1_64.AC7 from the room\'s strip, the Pulse gate opens a Pulse run; an even run is kept, an uneven or a wrong key\'s run is not', async ({ page }) => {
  const errors = await toRoom(page);
  await page.evaluate(() => window.__game.registry.get('context').profiles.holdPiece('little-steps'));
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('profile');
  });
  await waitForScene(page, 'profile');
  await press(page, 'profile', 'The piece\'s map');
  await waitForScene(page, 'pieceMap');
  await expect.poll(() => sceneTexts(page, 'pieceMap')).toContain('Pulse');
  await press(page, 'pieceMap', 'Pulse');
  await waitForScene(page, 'practice');
  const first = await pulseKeys(page);
  expect(first.layer).toBe('pulse');
  expect(first.keys.length).toBeGreaterThan(1);
  // uneven: every other gap long, then short
  await playInTime(page, first.keys, 600, { stretch: (i) => (i % 2 === 0 ? 1.35 : 0.7) });
  await expect.poll(() => nextRun(page), { timeout: 10_000 }).toBe(true);
  expect((await pulseProgress(page))?.units.filter((m) => m !== null)).toEqual([]);
  // the uneven bars stay marked on the next run until its first key
  await expect.poll(() => unevenShown(page)).toBeGreaterThan(0);
  expect((await pulseProgress(page))?.uneven).toBe(1);
  // a wrong key is waited for (the run plays on to its end) and the run does not count
  const again = await pulseKeys(page);
  expect(again.first).toBe(first.first);
  await page.evaluate(() => {
    (window.__game.scene.getScene('practice') as unknown as { afterLearnRun: boolean }).afterLearnRun = false;
  });
  await playInTime(page, again.keys.slice(0, 1), 600);
  await expect.poll(() => unevenShown(page)).toBe(0);
  await playInTime(page, again.keys.slice(1), 600, { wrongBefore: 0 });
  await expect.poll(() => nextRun(page), { timeout: 10_000 }).toBe(true);
  // the bar with the wrong key earns nothing, the even bars after it their rests (rule 9), and the run is asked again
  const wrong = await pulseProgress(page);
  expect(wrong?.units[0]).toBeNull();
  expect(wrong?.uneven).toBe(2);
  // even: the run counts (the first of the whole runs), every bar has its rest
  await page.evaluate(() => {
    (window.__game.scene.getScene('practice') as unknown as { afterLearnRun: boolean }).afterLearnRun = false;
  });
  const last = await pulseKeys(page);
  expect(last.first).toBe(first.first);
  await playInTime(page, last.keys, 600);
  await expect.poll(() => nextRun(page), { timeout: 10_000 }).toBe(true);
  const even = await pulseProgress(page);
  expect(even?.units[0]).not.toBeNull();
  expect(even?.units.every((m) => m !== null)).toBe(true);
  expect(even?.streak).toBe(1);
  expectNoErrors(errors);
});
