// Covers ft_1_32.AC27, ft_1_62.AC4, ft_1_62.AC5, ft_1_62.AC6, ft_1_62.AC7, ft_1_62.AC8, ft_1_62.AC9, ft_1_62.AC10, ft_1_62.AC11, ft_1_62.AC14, ft_1_64.AC5, ft_1_64.AC7, ft_1_64.AC8, ft_1_64.AC9, ft_1_64.AC12, ft_1_64.AC13, ft_1_64.AC16, ft_1_35.AC6, ft_1_68.AC1, ft_1_68.AC2.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { bookTool, clickButton, clickToolbar, expectNoErrors, goToMainMenu, letGameRun, openGame, openPiece, playWithVirtualPiano, profileButton, sceneButton, sceneTexts, showMenuPageWith, songsButton, waitForScene, wonPrize } from './helpers';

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
  // nothing suggested either (core_26): the teacher's switch
  await page.evaluate(async () => {
    await window.__game.registry.get('context').profiles.updateLearnSettings({ suggest: false });
    window.__game.scene.stop('profile');
    window.__game.scene.start('profile');
  });
  await waitForScene(page, 'profile');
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
  // the brass note stands on the next stage, the one press that plays it
  expect(await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { root: { getByName(name: string): unknown } }).root.getByName('nextNote') !== null)).toBe(true);
  // the lit gate: one press into learning, Back to the room
  await press(page, 'profile', 'Notes');
  await waitForScene(page, 'practice');
  expect(await learning(page)).toBe(true);
  await clickToolbar(page, 'back');
  await waitForScene(page, 'profile');
  // the strip elsewhere: the map; a gate there into learning, Back to the map, Back on the map to the room
  await press(page, 'profile', 'The piece\'s map');
  await waitForScene(page, 'pieceMap');
  await expect.poll(() => sceneTexts(page, 'pieceMap')).toEqual(expect.arrayContaining(['Little Steps', 'Notes']));
  // the Notes gate's four bars as pips, none done
  expect(await page.evaluate(() => (window.__game.scene.getScene('pieceMap') as unknown as { root: { getByName(name: string): unknown } }).root.getByName('pips:notes') !== null)).toBe(true);
  // the player's totem stands on the next stage, Notes, the press that plays it
  expect(await page.evaluate(() => (window.__game.scene.getScene('pieceMap') as unknown as { root: { getByName(name: string): unknown } }).root.getByName('totem') !== null)).toBe(true);
  await press(page, 'pieceMap', 'Notes');
  await waitForScene(page, 'practice');
  expect(await learning(page)).toBe(true);
  await clickToolbar(page, 'back');
  await waitForScene(page, 'pieceMap');
  await clickToolbar(page, 'back');
  await waitForScene(page, 'profile');
  expectNoErrors(errors);
});

/** The middle of the word `value` as it is drawn on the map, in page pixels. */
const wordOnMap = (page: Page, value: string) => page.evaluate((word) => {
  const { root } = window.__game.scene.getScene('pieceMap') as unknown as { root: { x: number; y: number; scaleX: number; list: { text?: string; x: number; y: number; width: number; height: number; scaleX: number; scaleY: number }[] } };
  const text = root.list.find((o) => o.text === word);
  if (!text) throw new Error(`no word ${word} on the map`);
  const canvas = document.querySelector('canvas')!, rect = canvas.getBoundingClientRect(), k = rect.width / canvas.width;
  return { x: rect.left + (root.x + (text.x + (text.width * text.scaleX) / 2) * root.scaleX) * k, y: rect.top + (root.y + (text.y + (text.height * text.scaleY) / 2) * root.scaleX) * k };
}, value);

test('ft_1_62.AC7 the word under a stage opens the stage as its picture does', async ({ page }) => {
  const errors = await toRoom(page);
  await page.evaluate(() => {
    void window.__game.registry.get('context').profiles.holdPiece('little-steps');
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap');
  });
  await waitForScene(page, 'pieceMap');
  await expect.poll(() => sceneTexts(page, 'pieceMap')).toEqual(expect.arrayContaining(['Little Steps', 'Notes']));
  await letGameRun(page, 2);
  const word = await wordOnMap(page, 'Notes');
  await page.mouse.click(word.x, word.y);
  await waitForScene(page, 'practice');
  expect(await learning(page)).toBe(true);
  expectNoErrors(errors);
});

test('ft_1_62.AC11 Back swings the map shut to where it lies tucked, then the room opens', async ({ page }) => {
  const errors = await toRoom(page);
  await page.evaluate(() => window.__game.registry.get('context').profiles.holdPiece('little-steps'));
  /** Opens the map, waits until it lies open and presses Back twice: how far its paper has turned each time the game steps, until the room is there, and whether its strip is there too. */
  const rolled = async () => {
    await page.evaluate(() => {
      for (const key of ['profile', 'pieceMap']) window.__game.scene.stop(key);
      window.__game.scene.start('pieceMap');
    });
    await waitForScene(page, 'pieceMap');
    await expect.poll(() => sceneButton(page, 'pieceMap', 'Notes')).toBeGreaterThanOrEqual(0);
    return page.evaluate(() => new Promise<{ turned: number[]; strip: boolean }>((resolve) => {
      const scene = window.__game.scene.getScene('pieceMap') as unknown as { back(): void; swung: { sheet: { image: { rotation: number } }[] } | null };
      const paper = scene.swung!.sheet[0]!.image, turned: number[] = [];
      let done = false;
      const step = () => {
        // still opening, or told already: nothing
        if (done || (turned.length === 0 && paper.rotation !== 0)) return;
        if (turned.length === 0) { scene.back(); scene.back(); }
        if (window.__game.scene.getScenes(true).some((s) => s.scene.key === 'profile')) {
          done = true;
          const room = window.__game.scene.getScene('profile') as unknown as { buttons: { options: { label: string } }[] };
          resolve({ turned, strip: room.buttons.some((b) => b.options.label === 'Notes') });
        } else turned.push(paper.rotation);
      };
      window.__game.events.on('step', step);
    }));
  };
  const { turned, strip } = await rolled();
  expect(turned.length).toBeGreaterThan(2);
  expect(Math.abs(turned.at(-1)!)).toBeGreaterThan(0.8);
  expect(turned.map(Math.abs)).toEqual(turned.map(Math.abs).sort((a, b) => a - b));
  // the room is drawn with its strip from the first moment
  expect(strip).toBe(true);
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

test('ft_1_62.AC8 while another piece is in hand, the teacher\'s week piece shows as a hat by the swap, its title in the swap\'s bubble', async ({ page }) => {
  const errors = await toRoom(page);
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context');
    profiles.holdPiece('little-steps');
    const due = new Date();
    due.setDate(due.getDate() + 14);
    await profiles.saveCurriculum(profiles.profile.id, { base: 85, calendar: [], pieces: [{ piece: 'both-hands', deadline: due.toISOString().slice(0, 10), priority: 5 }] });
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap');
  });
  await waitForScene(page, 'pieceMap');
  const hat = () => page.evaluate(() => (window.__game.scene.getScene('pieceMap') as unknown as { root: { getByName(name: string): unknown } }).root.getByName('weekHat') !== null);
  await expect.poll(hat).toBe(true);
  await expect.poll(() => sceneButton(page, 'pieceMap', 'Another piece: Both Hands')).toBeGreaterThanOrEqual(0);
  if (process.env.SHOT_DIR) await page.waitForTimeout(1500).then(() => page.screenshot({ path: `${process.env.SHOT_DIR}/map-week.png` }));
  // the week piece itself in hand: nothing to swap to
  await page.evaluate(() => {
    window.__game.registry.get('context').profiles.holdPiece('both-hands');
    window.__game.scene.stop('pieceMap');
    window.__game.scene.start('pieceMap');
  });
  await expect.poll(() => sceneButton(page, 'pieceMap', 'Another piece')).toBeGreaterThanOrEqual(0);
  await page.waitForTimeout(500);
  expect(await hat()).toBe(false);
  expectNoErrors(errors);
});

/** Kiur pressed in the room with a piece in hand, and Learn on his board: his Learn book. */
async function kiurLearnBook(page: Page): Promise<void> {
  await page.evaluate(() => window.__game.registry.get('context').profiles.holdPiece('little-steps'));
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('profile');
  });
  await waitForScene(page, 'profile');
  await press(page, 'profile', 'Kiur');
  await press(page, 'profile', 'Learn');
  await waitForScene(page, 'menu');
  expect(await sceneTexts(page, 'menu')).toContain('Learn with Kiur');
}

test('ft_1_62.AC9 a piece learned from Kiur\'s board is a one-off: the piece in hand stays', async ({ page }) => {
  const errors = await toRoom(page);
  await kiurLearnBook(page);
  await openPiece(page, 'Both Hands');
  expect(await learning(page)).toBe(true);
  // the learning has begun and kept its first save; the piece in hand is still the one the student works on
  await page.waitForTimeout(300);
  expect(await inHand(page)).toBe('little-steps');
  expectNoErrors(errors);
});

test('ft_1_32.AC27 Kiur\'s Learn book opens the songs; a song\'s piece is learned from its song page as a one-off, and Back comes to the song page', async ({ page }) => {
  const errors = await toRoom(page);
  await kiurLearnBook(page);
  await clickButton(page, 'menu', await bookTool(page, 'Songs'));
  await waitForScene(page, 'songs');
  // the songs alone: no new song, no whole-song play
  const texts = await sceneTexts(page, 'songs');
  expect(texts).not.toContain('+ New song');
  expect(await sceneButton(page, 'songs', 'Play Made-up Morning')).toBe(-1);
  await clickButton(page, 'songs', await songsButton(page, 'Made-up Morning'));
  await waitForScene(page, 'song');
  // the whole song is not a piece: no button learns it; the first piece, the intro, is selected and learns
  expect(await sceneButton(page, 'song', 'Learn Made-up Morning')).toBe(-1);
  expect(await page.evaluate(() => (window.__game.scene.getScene('song') as unknown as { buttons: { options: { label: string } }[] }).buttons
    .filter((b) => b.options.label === 'Learn Intro').length)).toBeGreaterThanOrEqual(1);
  expect(await page.evaluate(() => (window.__game.scene.getScene('song') as unknown as { selected: string | null }).selected)).not.toBeNull();
  await press(page, 'song', 'Learn Intro');
  await waitForScene(page, 'practice');
  expect(await learning(page)).toBe(true);
  expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { fullChart: { id: string } }).fullChart.id)).toBe('morning-song-intro');
  await page.waitForTimeout(300);
  expect(await inHand(page)).toBe('little-steps');
  await clickToolbar(page, 'back');
  await waitForScene(page, 'song');
  // Back from the song page and the list returns to Kiur's book
  await page.keyboard.press('Escape');
  await waitForScene(page, 'songs');
  await page.keyboard.press('Escape');
  await waitForScene(page, 'menu');
  expect(await sceneTexts(page, 'menu')).toContain('Learn with Kiur');
  expectNoErrors(errors);
});

test('ft_1_62.AC9 the map\'s swap takes a song\'s piece in hand from its song page', async ({ page }) => {
  const errors = await toRoom(page);
  await page.evaluate(() => window.__game.registry.get('context').profiles.holdPiece('little-steps'));
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap');
  });
  await waitForScene(page, 'pieceMap');
  await press(page, 'pieceMap', 'Another piece');
  await waitForScene(page, 'menu');
  await clickButton(page, 'menu', await bookTool(page, 'Songs'));
  await waitForScene(page, 'songs');
  await clickButton(page, 'songs', await songsButton(page, 'Made-up Morning'));
  await waitForScene(page, 'song');
  await press(page, 'song', 'Take Intro in hand');
  await waitForScene(page, 'pieceMap');
  await expect.poll(() => inHand(page)).toBe('morning-song-intro');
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
 * Play keys through the virtual EZ-220 at their written times, a quarter `quarterMs` long, timed in the page itself and
 * stamped with their written moment, so the gaps hold also on a slow machine. `stretch` gives a key's gap a factor (uneven playing); `wrongBefore` presses a wrong key
 * (a semitone up) just before each key with one of those indexes.
 */
async function playInTime(page: Page, keys: { midi: number; at: number }[], quarterMs: number, options: { stretch?: (i: number) => number; wrongBefore?: number[] } = {}): Promise<void> {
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
      // each key carries the moment it was meant (as a real key's message does): a timer that fires late on a busy machine
      // does not make the playing uneven
      const stamp = start + times[i]!;
      if (wrongBefore.includes(i)) {
        window.__virtualDevice!.press(key.midi + 1, 80, stamp - 1);
        window.__virtualDevice!.release(key.midi + 1);
      }
      window.__virtualDevice!.press(key.midi, 80, stamp);
      window.__virtualDevice!.release(key.midi);
    }
  }, { keys, times, wrongBefore: options.wrongBefore ?? [] });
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

test('ft_1_64.AC7 from the room\'s strip, the Pulse gate opens a Pulse run; an even run is kept, an uneven one or one with two wrong keys is not', async ({ page }) => {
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
  // a wrong key is waited for (the run plays on to its end); two are past the one a short whole piece may slip (rule 8), so the run does not count
  const again = await pulseKeys(page);
  expect(again.first).toBe(first.first);
  await page.evaluate(() => {
    (window.__game.scene.getScene('practice') as unknown as { afterLearnRun: boolean }).afterLearnRun = false;
  });
  await playInTime(page, again.keys.slice(0, 1), 600);
  await expect.poll(() => unevenShown(page)).toBe(0);
  await playInTime(page, again.keys.slice(1), 600, { wrongBefore: [0, 1] });
  await expect.poll(() => nextRun(page), { timeout: 10_000 }).toBe(true);
  // the bar with the wrong keys earns nothing, the even bars after it their rests (rule 9), and the run is asked again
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
  // the rests are drawn in the prize column at the sheet's top right, the time signature still to win (ft_1_64.AC5)
  const column = await page.evaluate(() =>
    (window.__game.scene.getScene('practice') as unknown as { playSession: { pulsePrizesShown: { kind: string; medal: string | null }[] } }).playSession.pulsePrizesShown);
  expect(column.filter((g) => g.kind === 'barRest').every((g) => g.medal !== null)).toBe(true);
  expect(column.find((g) => g.kind === 'signature')?.medal).toBeNull();
  expectNoErrors(errors);
});

test('ft_1_64.AC5 ft_1_64.AC8 the second even whole run wins Pulse: its time signature grows, flies onto the piece\'s card, and stands on the map', async ({ page }) => {
  const errors = await toRoom(page);
  await page.evaluate(() => {
    const profiles = window.__game.registry.get('context').profiles;
    profiles.holdPiece('little-steps');
    // one counted whole run already: the next even one wins the layer
    return profiles.saveLearnProgress('little-steps', {
      ...profiles.learnProgressOf('little-steps'),
      pulse: { step: 0, streak: 1, streakMedals: ['gold'], recall: false, uneven: 0, lastDay: null, units: ['gold', 'gold', 'gold', 'gold'], chunks: ['gold'], bpm: 100 },
    });
  });
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap');
  });
  await waitForScene(page, 'pieceMap');
  await press(page, 'pieceMap', 'Pulse');
  await waitForScene(page, 'practice');
  await playInTime(page, (await pulseKeys(page)).keys, 600);
  await expect.poll(async () => (await pulseProgress(page) as { signature?: string } | undefined)?.signature, { timeout: 10_000 }).toMatch(/gold|silver|bronze/);
  // the time signature has lifted off the column and grown in the middle of the sheet; a key goes on to the book
  await expect.poll(() => wonPrize(page)).toMatchObject({ still: true, onSheet: true, goOn: true });
  // the won moment stays until a key: then the book opens
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { learnedGoOn: unknown }).learnedGoOn !== null), { timeout: 10_000 }).toBe(true);
  // the flight can be over within a few frames on a busy machine: the book's signs are noted at every frame, from before the key
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { __signs: string[] }).__signs = seen;
    const look = () => {
      const scene = window.__game.scene.getScenes(true).find((x) => x.scene.key === 'menu') as unknown as { children: { list: { name: string; list?: { name: string }[] }[] } } | undefined;
      const names = scene?.children.list.flatMap((o) => [o, ...(o.list ?? [])]).map((o) => o.name).filter((n) => n === 'clefFlight' || /^signaturePrize:(gold|silver|bronze)$/.test(n)).join(' ') ?? '';
      if (names !== '' && names !== seen.at(-1)) seen.push(names);
      window.__game.events.once('poststep', look);
    };
    look();
    window.__virtualDevice!.press(60, 80);
    window.__virtualDevice!.release(60);
  });
  // it flies, then lands as the one time signature on the card
  await expect.poll(() => page.evaluate(() => (window as unknown as { __signs: string[] }).__signs)).toEqual(['clefFlight', expect.stringMatching(/^signaturePrize:\w+$/)]);
  // then back to the map, Pulse's stage its beacon painted in the medal
  await waitForScene(page, 'pieceMap');
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('pieceMap') as unknown as { stagesShown: { look: string; prize: string }[] }).stagesShown[1])).toEqual(expect.objectContaining({ look: 'won', prize: 'beacon' }));
  expectNoErrors(errors);
});

test('ft_1_35.AC6 the book\'s card shows the metronome mark beside the time signature and the clef, and a won mark flies onto it', async ({ page }) => {
  const errors = await toRoom(page);
  // seeded through the save: Pulse played, Tempo opened and its final pass counted in silver (the screen's run is slice 2)
  await page.evaluate(() => {
    const profiles = window.__game.registry.get('context').profiles;
    const bars = window.__game.registry.get('context').pieces.find('little-steps').chart.bars.length as number;
    const row = <T,>(v: T) => Array.from({ length: bars }, () => v);
    return profiles.saveLearnProgress('little-steps', {
      ...profiles.learnProgressOf('little-steps'),
      pulse: { step: 0, streak: 0, streakMedals: [], recall: false, uneven: 0, lastDay: null, units: [], chunks: [], bpm: 100 },
      tempo: {
        held: row(100), streak: row(2), pass: 100, start: 80, medal: 'silver', wonAt: 100, sore: [], state: 'final',
        current: { from: 0, bars: row(null), fixed: [], walked: [], rushed: [] }, passes: 0, bestHeld: bars, flat: 0, lastDay: '2000-01-10',
      },
    });
  });
  // where the practice screen left the grown mark, on the screen
  const box = { x: 600, y: 80, w: 120, h: 80 };
  await page.evaluate((from) => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('menu', { clefFlight: { chartId: 'little-steps', before: null, after: 'silver', from, mark: { bpm: 100 } } });
  }, box);
  await waitForScene(page, 'menu');
  const signs = () => page.evaluate(() => {
    const scene = window.__game.scene.getScene('menu') as unknown as { children: { list: { name: string; list?: { name: string }[] }[] } };
    return scene.children.list.flatMap((o) => [o, ...(o.list ?? [])]).map((o) => o.name).filter((n) => /^(clefFlight|metronomePrize|signaturePrize|clefPrize)/.test(n));
  });
  // the mark's outline waits on the card while the won one drops onto it, then shows its medal, beside Pulse's sign and the clef
  await expect.poll(async () => (await signs()).filter((n) => n === 'metronomePrize:silver'), { timeout: 5_000 }).toHaveLength(1);
  await expect.poll(signs).not.toContain('clefFlight');
  const shown = await signs();
  expect(shown.some((n) => n.startsWith('signaturePrize:'))).toBe(true);
  expect(shown.some((n) => n.startsWith('clefPrize:'))).toBe(true);
  expectNoErrors(errors);
});

test('ft_1_64.AC16 a Pulse step that gives way for the day leaves its faint time signature beside Notes\' arriving clef', async ({ page }) => {
  const errors = await toRoom(page);
  // the first chunk is confirmed in Notes, and its Pulse step has one try left today
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context');
    profiles.holdPiece('both-hands');
    const today = new Date();
    const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const missed = { day, step: 0, kind: 'confirm', firstBar: 0, bpm: 100, spread: 30, drift: 0, stops: 0, counts: false, bars: [40, 40, 40, 40] };
    await profiles.saveLearnProgress('both-hands', {
      ...profiles.learnProgressOf('both-hands'), step: 5, lastDay: day, medals: ['gold', 'gold', 'gold', 'gold', 'gold'], stepBars: 1,
      pulse: { step: 0, streak: 0, streakMedals: [], recall: false, uneven: 0, lastDay: day, units: [], chunks: [], bpm: 100, tests: Array.from({ length: 5 }, () => missed) },
    });
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap');
  });
  await waitForScene(page, 'pieceMap');
  await press(page, 'pieceMap', 'Pulse');
  await waitForScene(page, 'practice');
  const { layer, keys } = await pulseKeys(page);
  expect(layer).toBe('pulse');
  await playInTime(page, keys, 600, { stretch: (i) => (i % 2 === 0 ? 1.35 : 0.7) });
  await page.waitForFunction(() => {
    const { learn, playSession } = window.__game.scene.getScene('practice') as unknown as { learn: { layer?: string } | null; playSession: { gaveWayShown: boolean; signArriving: boolean } | null };
    return learn?.layer === undefined && playSession?.signArriving === true && playSession.gaveWayShown;
  }, undefined, { timeout: 10_000 });
  expectNoErrors(errors);
});

test('ft_1_64.AC12 ft_1_64.AC13 a chunk confirmed in Notes goes on in Pulse on the same bars and, once even, back to Notes; the map lights Pulse while it is due', async ({ page }) => {
  const errors = await toRoom(page);
  // the first chunk is grown; its confirmation play is next
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context');
    profiles.holdPiece('both-hands');
    const today = new Date();
    const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    await profiles.saveLearnProgress('both-hands', { ...profiles.learnProgressOf('both-hands'), step: 4, lastDay: day, medals: ['gold', 'gold', 'gold', 'gold'], stepBars: 1 });
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap');
  });
  await waitForScene(page, 'pieceMap');
  const lit = () => page.evaluate(() => (window.__game.scene.getScene('pieceMap') as unknown as { gatesShown: { layer: string; next: boolean }[] }).gatesShown.find((g) => g.next)?.layer);
  const shot = async (name: string) => { if (process.env.SHOT_DIR) await page.waitForTimeout(700).then(() => page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` })); };
  await expect.poll(() => sceneTexts(page, 'pieceMap')).toEqual(expect.arrayContaining(['Both Hands', 'Notes']));
  await press(page, 'pieceMap', 'Notes');
  await waitForScene(page, 'learnResume');
  await clickButton(page, 'learnResume', 0);
  await waitForScene(page, 'practice');
  const notes = await pulseKeys(page);
  expect([notes.layer, notes.first]).toEqual(['notes', 0]);
  await shot('1-notes-chunk');
  await playInTime(page, notes.keys, 500);
  await shot('2-notes-confirmed');
  // the hands play on past the end of the chunk and into Pulse: those keys start nothing, and its sign stays (ft_1_64.AC13).
  // The keys are stamped evenly, as a keyboard stamps them: on a busy machine the page stands still while Pulse is laid out,
  // and a key stamped after that would count as the first after a pause
  const signStays = await page.evaluate(async () => {
    const practice = () => window.__game.scene.getScene('practice') as unknown as { learn: { layer?: string } | null; playSession: { signArriving: boolean } | null };
    const arrives = () => practice().learn?.layer === 'pulse' && practice().playSession?.signArriving === true;
    const everyMs = 200;
    let at = performance.now();
    const tap = () => {
      window.__virtualDevice!.press(71, 80, at);
      window.__virtualDevice!.release(71, at);
      at += everyMs;
    };
    const wait = () => new Promise((resolve) => setTimeout(resolve, everyMs));
    for (let i = 0; i < 50 && !arrives(); i++) { tap(); await wait(); }
    for (let i = 0; i < 3; i++) { tap(); await wait(); }
    // looked at right after a key, which shows the sign anew unless one before it has started the run
    tap();
    return arrives();
  });
  expect(signStays).toBe(true);
  await expect.poll(async () => (await pulseKeys(page)).layer, { timeout: 10_000 }).toBe('pulse');
  // Pulse's own sign arrives on the sheet, so the same bars are no repeat for a mistake
  const arriving = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playSession: { signArriving: boolean } | null }).playSession?.signArriving === true);
  await expect.poll(arriving).toBe(false);
  const pulse = await pulseKeys(page);
  // the first key after a pause starts it
  const firstStep = (keys: typeof pulse.keys) => keys.filter((k) => k.at === keys[0]!.at);
  await page.waitForTimeout(800);
  const step = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playSession: { controller: { getState(): { stepIndex: number } } } }).playSession.controller.getState().stepIndex);
  expect(await step()).toBe(0);
  await playInTime(page, firstStep(pulse.keys), 500);
  await expect.poll(step).toBe(1);
  expect([pulse.first, pulse.keys.length]).toEqual([0, notes.keys.length]);
  await shot('3-pulse-chunk');
  // left here, the map lights Pulse; its gate goes on with the same step
  await clickToolbar(page, 'back');
  await waitForScene(page, 'pieceMap');
  await expect.poll(lit).toBe('pulse');
  await shot('4-map-pulse-lit');
  await press(page, 'pieceMap', 'Pulse');
  await waitForScene(page, 'practice');
  await playInTime(page, (await pulseKeys(page)).keys, 500);
  await shot('5-pulse-counted');
  await expect.poll(async () => (await pulseKeys(page)).layer, { timeout: 10_000 }).toBe('notes');
  const nextChunk = await pulseKeys(page);
  expect(nextChunk.first).toBe(4);
  // the hands had paused already: a key at once, the sign still on the sheet, starts the run
  await playInTime(page, firstStep(nextChunk.keys), 500);
  await expect.poll(step).toBe(1);
  await shot('6-notes-next-chunk');
  await clickToolbar(page, 'back');
  await waitForScene(page, 'pieceMap');
  await expect.poll(lit).toBe('notes');
  expectNoErrors(errors);
});

test('ft_1_64.AC9 after three uneven runs of a step the next run clicks from its first key', async ({ page }) => {
  const errors = await toRoom(page);
  await page.evaluate(() => {
    const profiles = window.__game.registry.get('context').profiles;
    profiles.holdPiece('little-steps');
    return profiles.saveLearnProgress('little-steps', {
      ...profiles.learnProgressOf('little-steps'),
      pulse: { step: 0, streak: 0, streakMedals: [], recall: false, uneven: 3, lastDay: null, units: [], chunks: [], bpm: 100 },
    });
  });
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap');
  });
  await waitForScene(page, 'pieceMap');
  await press(page, 'pieceMap', 'Pulse');
  await waitForScene(page, 'practice');
  const clicking = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { metronomeOn: boolean }).metronomeOn);
  // no count-in: silent until the first key, then the click
  expect(await clicking()).toBe(false);
  const keys = (await pulseKeys(page)).keys;
  await playInTime(page, keys.slice(0, 1), 600);
  await expect.poll(clicking).toBe(true);
  expectNoErrors(errors);
});

test('ft_1_64.AC17 a Pulse step that failed again and again brings its hardest bars alone, framed, and after one even lap the step again', async ({ page }) => {
  const errors = await toRoom(page);
  await page.evaluate(() => {
    const profiles = window.__game.registry.get('context').profiles, day = new Date();
    const lastDay = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    profiles.holdPiece('little-steps');
    // on the first four bars four runs in a row did not count, three of them for bar 3
    return profiles.saveLearnProgress('little-steps', {
      ...profiles.learnProgressOf('little-steps'),
      pulse: { step: 0, streak: 0, streakMedals: [], recall: false, uneven: 4, lastDay, units: [], chunks: [], bpm: 100, failed: { runs: 4, bars: [{ bar: 1, runs: 1 }, { bar: 2, runs: 3 }] } },
    });
  });
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap');
  });
  await waitForScene(page, 'pieceMap');
  await press(page, 'pieceMap', 'Pulse');
  await waitForScene(page, 'practice');
  const asked = () => page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as { learn: { run: { kind: string; firstBar: number; lastBar: number } }; ownSectionMarks(): { run?: { text: string } } | null };
    const { kind, firstBar, lastBar } = scene.learn.run;
    return { kind, firstBar, lastBar, mark: scene.ownSectionMarks()?.run?.text ?? null };
  });
  expect(await asked()).toEqual({ kind: 'step', firstBar: 0, lastBar: 3, mark: null });
  const step = (await pulseKeys(page)).keys;
  await playInTime(page, step, 500, { wrongBefore: [step.length - 2, step.length - 1] });
  await expect.poll(asked, { timeout: 10_000 }).toEqual({ kind: 'loop', firstBar: 1, lastBar: 2, mark: '↻ _' });
  // the lap is asked once the marks of the run before have been seen
  await expect.poll(() => page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as { afterLearnRun: boolean; leaving: boolean };
    return scene.afterLearnRun && !scene.leaving;
  }), { timeout: 10_000 }).toBe(true);
  if (process.env.LOOP_SHOTS) await page.screenshot({ path: `${process.env.LOOP_SHOTS}/5-pulse-loop.png` });
  const lap = (await pulseKeys(page)).keys;
  expect(lap.length).toBeLessThan(step.length);
  await playInTime(page, lap, 500);
  await expect.poll(asked, { timeout: 10_000 }).toMatchObject({ kind: 'step', firstBar: 0, lastBar: 3 });
  expectNoErrors(errors);
});

test('ft_1_64.AC9 ft_1_64.AC17 ft_1_32.AC29 ft_1_32.AC31 the teacher turns the help click, the loops, the new piece heard first off for a player on the Learn help page, and Save keeps it', async ({ page }) => {
  const errors = await openGame(page);
  await goToMainMenu(page);
  await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
  await press(page, 'teacher', 'Learn help');
  await waitForScene(page, 'teacherLearnHelp');
  await expect.poll(() => sceneTexts(page, 'teacherLearnHelp')).toEqual(expect.arrayContaining(['Learn help', 'New piece: hear it once', 'Notes: loop a missed note']));
  // what each does is written under them
  const words = async () => (await sceneTexts(page, 'teacherLearnHelp')).join(' ').replace(/\s+/g, ' ');
  expect(await words()).toContain('it is played whole, once. Any key stops it.');
  expect(await words()).toContain('6 tries at most.');
  if (process.env.WORKSET_SHOTS) await page.screenshot({ path: 'test-logs/worksets/12-teacher-aids.png' });
  // the lines' No: the new piece and the loop, then the click on the next page
  const no = (nth: number) => page.evaluate((n) => (window.__game.scene.getScene('teacherLearnHelp').buttons as { options: { label: string } }[]).flatMap((b, i) => (b.options.label === 'No' ? [i] : []))[n]!, nth);
  const draft = () => page.evaluate(() => {
    const help = (window.__game.scene.getScene('teacherLearnHelp') as unknown as { learnHelp: { hearFirst?: boolean; noteLoop?: boolean; pulseHelp?: boolean } | null }).learnHelp;
    return [help?.hearFirst, help?.noteLoop, help?.pulseHelp];
  });
  await clickButton(page, 'teacherLearnHelp', await no(0));
  await expect.poll(draft).toEqual([false, undefined, undefined]);
  await clickButton(page, 'teacherLearnHelp', await no(1));
  await expect.poll(draft).toEqual([false, false, undefined]);
  await press(page, 'teacherLearnHelp', 'Next');
  await expect.poll(() => sceneTexts(page, 'teacherLearnHelp')).toContain('Pulse: help click');
  await clickButton(page, 'teacherLearnHelp', await no(0));
  await expect.poll(draft).toEqual([false, false, false]);
  expect(await words()).toContain('the hardest bar and its lead-in are played alone until even, 6 times at most.');
  await clickButton(page, 'teacherLearnHelp', await no(1));
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('teacherLearnHelp') as unknown as { learnHelp: { pulseLoop?: boolean } | null }).learnHelp?.pulseLoop)).toBe(false);
  if (process.env.LOOP_SHOTS) await page.screenshot({ path: `${process.env.LOOP_SHOTS}/4-teacher.png` });
  await press(page, 'teacherLearnHelp', 'Save');
  const player = await page.evaluate(() => (window.__game.scene.getScene('teacherLearnHelp') as unknown as { player: string }).player);
  await expect.poll(() => page.evaluate((id) => window.__game.registry.get('context').profiles.learnSettingsOf(id).then((s: { hearFirst?: boolean; noteLoop?: boolean; pulseHelp?: boolean } | null) => [s?.hearFirst, s?.noteLoop, s?.pulseHelp]), player)).toEqual([false, false, false]);
  expectNoErrors(errors);
});

const QUEST_SHOTS = process.env.QUEST_SHOTS;
/** What the map shows of its side quests and gates, read in one go. */
const mapQuests = (page: Page) => page.evaluate(() => {
  const map = window.__game.scene.getScene('pieceMap') as unknown as { questsShown: { layer: string; beside: string; won: boolean; numbers: { done: number; of: number }[] }[]; gatesShown: { layer: string; next: boolean }[]; root: { getByName(name: string): unknown } };
  return {
    quests: map.questsShown.map((q) => ({ layer: q.layer, beside: q.beside, won: q.won, count: `${q.numbers[0]?.done}/${q.numbers[0]?.of}` })),
    gates: map.gatesShown.map((g) => g.layer), next: map.gatesShown.find((g) => g.next)?.layer ?? null,
    open: map.root.getByName('quest:firstSight:open') !== null, won: map.root.getByName('quest:firstSight:won') !== null,
    trinket: map.root.getByName('trinket:firstSight') !== null,
  };
});

test('ft_1_62.AC15 ft_1_68.AC1 ft_1_68.AC2 the First sight quest stands beside Notes off the path, opens First sight on the piece, is won by its passages, stands its trinket on the map and puts an eye on the book card', async ({ page }) => {
  const errors = await toRoom(page);
  await page.evaluate(() => window.__game.registry.get('context').profiles.holdPiece('little-steps'));
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap');
  });
  await waitForScene(page, 'pieceMap');
  // beside Notes with its count, never a gate: the lit next gate is still Notes
  await expect.poll(() => mapQuests(page)).toEqual({ quests: [{ layer: 'firstSight', beside: 'notes', won: false, count: '0/10' }, { layer: 'mend', beside: 'performance', won: false, count: expect.stringMatching(/^0\/\d+$/) }], gates: ['notes', 'pulse', 'tempo', 'performance'], next: 'notes', open: true, won: false, trinket: false });
  if (QUEST_SHOTS) {
    // the map's words show once it has swung open
    await page.waitForTimeout(1_000);
    await page.screenshot({ path: `${QUEST_SHOTS}/map-quest-open.png` });
  }
  await press(page, 'pieceMap', 'First sight');
  await waitForScene(page, 'firstSight');
  type Sight = { focus: { kind: string }; passage: { level: number; chart: { tempoMap: { bpm: number }[] } }; result: unknown; setFrame(change: { bpm?: number; bars?: number }): void };
  const sight = () => page.evaluate(() => {
    const s = window.__game.scene.getScene('firstSight') as unknown as Sight;
    return { focus: s.focus.kind, level: s.passage.level, bpm: s.passage.chart.tempoMap[0]!.bpm, done: s.result !== null };
  });
  // the passages take the piece's focus
  expect((await sight()).focus).toBe('piece');
  await page.evaluate(() => (window.__game.scene.getScene('firstSight') as unknown as Sight).setFrame({ bars: 4, bpm: 144 }));
  await expect.poll(() => sight().then((s) => s.bpm)).toBe(144);
  // nine counted passages of the piece already in the log, all right on time; the tenth, played now, wins the quest
  const { level } = await sight();
  await page.evaluate((lv) => {
    const profiles = window.__game.registry.get('context').profiles;
    const record = (i: number) => ({
      at: '2000-01-01T10:00:00.000Z', day: '2000-01-01', seed: `seed-${i}`, frame: { level: lv, bars: 4, bpm: 144, climb: 0 }, focus: 'piece-little-steps', level: lv, cover: 'none',
      notes: 8, rightOnTime: 8, beats: 16, beatsKept: 16, slips: 0, recovered: 0, xp: 1,
    });
    return profiles.saveSight({ ...profiles.sightLog, passages: Array.from({ length: 9 }, (_, i) => record(i)) });
  }, level);
  await playWithVirtualPiano(page, [60]);
  await expect.poll(() => sight().then((s) => s.done), { timeout: 30_000 }).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').profiles.learnProgressOf('little-steps').quests?.firstSight as string | undefined)).toBeDefined();
  // Back returns to the map: the quest won, the gates as they were
  await clickToolbar(page, 'back');
  await waitForScene(page, 'pieceMap');
  await expect.poll(() => mapQuests(page)).toMatchObject({ quests: [{ layer: 'firstSight', won: true, count: '10/10' }, { layer: 'mend', won: false }], next: 'notes', open: false, won: true, trinket: true });
  if (QUEST_SHOTS) {
    // the map's words show once it has swung open
    await page.waitForTimeout(1_000);
    await page.screenshot({ path: `${QUEST_SHOTS}/map-quest-won.png` });
  }
  // the book card shows the eye beside the clef
  await page.evaluate(() => {
    window.__game.scene.stop('pieceMap');
    window.__game.scene.start('menu');
  });
  await waitForScene(page, 'menu');
  await showMenuPageWith(page, 'Little Steps');
  const signs = () => page.evaluate(() => {
    const scene = window.__game.scene.getScene('menu') as unknown as { children: { list: { name: string; list?: { name: string }[] }[] } };
    return scene.children.list.flatMap((o) => [o, ...(o.list ?? [])]).map((o) => o.name).filter((n) => /^(eyePrize|clefPrize)/.test(n));
  });
  await expect.poll(signs).toEqual(expect.arrayContaining(['eyePrize:won']));
  if (QUEST_SHOTS) await page.screenshot({ path: `${QUEST_SHOTS}/book-card-eye.png` });
  expectNoErrors(errors);
});

/** The room as screen `key` shows it at `time` on the game's clock (now, when not given): each picture's name, place and strength; of a hidden one only that it is hidden, as where it was last shown is seen by nobody. */
const roomAt = (page: Page, key: string, time?: number) => page.evaluate(({ key, time }) => {
  type Part = { name: string; x: number; y: number; visible: boolean; alpha: number };
  const scene = window.__game.scene.getScene(key) as unknown as { animators: ((time: number) => void)[]; roomParts: number; root: { list: Part[] } };
  if (time !== undefined) scene.animators.forEach((animate) => animate(time));
  return scene.root.list.slice(0, scene.roomParts).map(({ name, x, y, visible, alpha }) => (visible ? { name, x, y, visible, alpha } : { name, visible }));
}, { key, time });

test('ft_1_62.AC10 the room behind the map stays as it was left and moves on, and closing the map changes nothing in it', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1', 'en', 'profiles');
  // a wanderer sent for today: the lighthouse window stands open and Kiur sits on its sill (ft_1_66)
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context');
    const d = new Date();
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    await profiles.saveCurriculum(profiles.profiles[0].id, { base: 85, pieces: [], calendar: [], cast: { sent: [{ wanderer: 'sailor', day, piece: 'little-steps' }] } });
  });
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  await expect.poll(async () => (await roomAt(page, 'profile')).filter((p) => p.name.startsWith('window:')).length).toBe(2);
  const left = await roomAt(page, 'profile', 60_000);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/room-before-map.png` });
  await press(page, 'profile', 'The piece\'s map');
  await waitForScene(page, 'pieceMap');
  await expect.poll(() => sceneButton(page, 'pieceMap', 'Notes')).toBeGreaterThanOrEqual(0);
  // the same moment on the clock gives the same room, thing by thing
  expect(await roomAt(page, 'pieceMap', 60_000)).toEqual(left);
  if (process.env.SHOT_DIR) await page.waitForTimeout(1500).then(() => page.screenshot({ path: `${process.env.SHOT_DIR}/room-under-map.png` }));
  // and it moves on by itself, also while a choice open over the map pauses the screen
  const moves = async (key: string) => {
    const before = JSON.stringify(await roomAt(page, key));
    await expect.poll(async () => JSON.stringify(await roomAt(page, key))).not.toBe(before);
  };
  await moves('pieceMap');
  const paused = (on: boolean) => page.evaluate((on) => {
    const { scene } = window.__game.scene.getScene('pieceMap') as unknown as { scene: { pause(): void; resume(): void } };
    if (on) scene.pause();
    else scene.resume();
  }, on);
  const isPaused = () => page.evaluate(() => (window.__game.scene.getScene('pieceMap') as unknown as { scene: { isPaused(): boolean } }).scene.isPaused());
  await paused(true);
  await expect.poll(isPaused).toBe(true);
  await moves('pieceMap');
  await paused(false);
  await expect.poll(isPaused).toBe(false);
  // back in the room: from its first drawing on the window stands open, never shut for a moment
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('profile') as unknown as { draw(): void; windowOpen: boolean };
    const draw = scene.draw.bind(scene);
    const seen: boolean[] = [];
    (window as unknown as { seenOpen: boolean[] }).seenOpen = seen;
    scene.draw = () => { seen.push(scene.windowOpen); draw(); };
  });
  await clickToolbar(page, 'back');
  await waitForScene(page, 'profile');
  await expect.poll(() => sceneButton(page, 'profile', 'The piece\'s map')).toBeGreaterThanOrEqual(0);
  await page.waitForTimeout(800);
  const seen = await page.evaluate(() => (window as unknown as { seenOpen: boolean[] }).seenOpen);
  expect(seen.length).toBeGreaterThan(0);
  expect(seen).not.toContain(false);
  expect(await roomAt(page, 'profile', 60_000)).toEqual(left);
  expectNoErrors(errors);
});

test('ft_1_62.AC10 the teacher waiting in the doorway stands there under the map too, before a carrier who waits behind her, and is there from the first drawing on the way back', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1', 'en', 'profiles');
  // her check-up is due today (ft_1_27.AC2)
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context');
    const d = new Date();
    const deadline = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    await profiles.saveCurriculum(profiles.profiles[0].id, { base: 85, pieces: [{ piece: 'little-steps', deadline, priority: 5 }], calendar: [], testWeekdays: [] });
  });
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  type Room = { talkState: unknown; carrierLine: unknown; draw(): void; root: { list: { name: string }[] } };
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as Room).talkState !== null)).toBe(true);
  // her line left with Esc: she waits in the doorway, a visitor come for errands behind her
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as Room).talkState)).toBeNull();
  await page.evaluate(() => {
    const room = window.__game.scene.getScene('profile') as unknown as Room & { redraw(): void };
    room.carrierLine = { carrier: { kind: 'visitor', id: 'ice-cream-seller' }, text: 'Hello', ask: false };
    room.redraw();
  });
  const doorway = async (key: string) => (await roomAt(page, key)).filter((p) => p.visible).map((p) => p.name).filter((n) => n === 'teacher' || n.startsWith('carrier'));
  expect(await doorway('profile')).toEqual(['teacher']);
  const left = await roomAt(page, 'profile', 60_000);
  // a piece due lies on a road, whose steps open the map: straight there
  await page.evaluate(async () => {
    await window.__game.registry.get('context').profiles.holdPiece('little-steps');
    window.__game.scene.stop('profile');
    window.__game.scene.start('pieceMap');
  });
  await waitForScene(page, 'pieceMap');
  await expect.poll(() => sceneButton(page, 'pieceMap', 'Notes')).toBeGreaterThanOrEqual(0);
  expect(await doorway('pieceMap')).toEqual(['teacher']);
  expect(await roomAt(page, 'pieceMap', 60_000)).toEqual(left);
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('profile') as unknown as Room;
    const draw = scene.draw.bind(scene);
    const seen: boolean[] = [];
    (window as unknown as { seenTeacher: boolean[] }).seenTeacher = seen;
    scene.draw = () => { draw(); seen.push(scene.root.list.some((o) => o.name === 'teacher')); };
  });
  await clickToolbar(page, 'back');
  await waitForScene(page, 'profile');
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as Room).talkState !== null)).toBe(true);
  const seen = await page.evaluate(() => (window as unknown as { seenTeacher: boolean[] }).seenTeacher);
  expect(seen.length).toBeGreaterThan(0);
  expect(seen).not.toContain(false);
  expectNoErrors(errors);
});

test('ft_1_62.AC14 the map shows the days the piece was practised once there is one, each day once', async ({ page }) => {
  const errors = await toRoom(page);
  await page.evaluate(() => window.__game.registry.get('context').profiles.holdPiece('little-steps'));
  const days = () => page.evaluate(() => (window.__game.scene.getScene('pieceMap') as unknown as { root: { list: { name: string; text?: string }[] } }).root.list.find((o) => o.name === 'practiceDays')?.text);
  const openMap = async () => {
    await page.evaluate(() => { for (const s of window.__game.scene.getScenes(true)) window.__game.scene.stop(s.scene.key); window.__game.scene.start('pieceMap'); });
    await waitForScene(page, 'pieceMap');
    await expect.poll(() => sceneButton(page, 'pieceMap', 'Notes')).toBeGreaterThanOrEqual(0);
  };
  await openMap();
  expect(await days()).toBeUndefined();
  await page.evaluate(() => window.__game.registry.get('context').profiles.recordBarPlays(['1998-10-05T10:00:00.000Z', '1998-10-05T11:00:00.000Z', '1998-10-07T10:00:00.000Z'].map((at) => ({
    at, pieceId: 'little-steps', bar: 0, mode: 'wait', tempoPercent: 100, notes: 4, firstTry: 4, timing: null, section: null, misses: [],
  }))));
  await openMap();
  await expect.poll(days).toBe('2');
  expectNoErrors(errors);
});
