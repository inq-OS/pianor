// Covers ft_1_21.AC26, AC28 and AC36: the exchange of question and answer opened from Puuvaim's talk over the knoll, lost once
// and won once, its records kept; and ft_1_52.AC7: the same in the oak spirit's concept form, with questions made at the
// student's level; and ft_1_70.AC9: the fisherman's; and ft_1_52.AC10: the Tartu student's, which asks reading. The ft_1_21 tests switch the concept form off, so every question is a pair of the book.
import { type Page } from '@playwright/test';
import { VOICE_RULES } from '../../src/core/voices/rules';
import { expect, test } from './fixtures';
import { activeScenes, becomePowerUser, clickButton, expectNoErrors, letGameRun, LITTLE_STEPS, loudnessesOf, menuButton, openGame, playWithVirtualPiano, pressInPanel, sceneButton, setShortPiano, waitForScene } from './helpers';

interface ExchangeView { showing: boolean; who: 'visitor' | 'student' | null; turn: number; pair: string | null; student: number; visitor: number; token: 'whole' | 'cracked' | 'visitor' | null; fact: string | null; done?: 'won' | 'lost' | 'left'; staffPair: string | null; made: 'level' | 'next' | null; level: number | null; warmUp: 'plain' | 'changed' | 'echo' | null; move: string | null; replaying: boolean; choice: 'right' | 'other' | null }
interface TalkState { showing: 'line' | 'student' | 'choices'; node: string }

const knoll = 'knoll';
const exchange = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { exchangeState: ExchangeView | null }).exchangeState, knoll);
const talk = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkState: TalkState | null }).talkState, knoll);
const endPhrase = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { endTugPhrase(): void }).endTugPhrase(), knoll);
const answerKeys = (page: Page) => page.evaluate((k) => ((window.__game.scene.getScene(k) as unknown as { exchangePhrase: { notes: { midi: number; tick: number }[] } | null }).exchangePhrase?.notes ?? []).map((n) => n.midi), knoll);

/** Four learned pieces with six sure pairs between them (au-clair 1, both-hands 2, twinkle 1, cave-rumble 2). */
const LEARNED = ['au-clair-de-la-lune', 'both-hands', 'twinkle-twinkle', 'cave-rumble'];

/** A student with learned pieces who knows the visitor (Puuvaim); `levels` puts them on the concept ladders and leaves the concept form on. */
async function seedStudent(page: Page, shown: boolean, learnedPieces: readonly string[], levels: Record<string, number> | null, visitor = 'puuvaim'): Promise<void> {
  await page.evaluate(async ({ learned, shown, levels, visitor }) => {
    const { profiles } = window.__game.registry.get('context');
    if (levels) profiles.active = { ...profiles.active, ladderLevels: { ...profiles.active.ladderLevels, ...levels } };
    else await profiles.updateLearnSettings({ conceptExchange: false });
    for (const piece of learned) {
      await profiles.saveLearnProgress(piece, { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z' });
    }
    const world = await profiles.worldOf(profiles.profile.id);
    await profiles.saveWorld(profiles.profile.id, {
      ...world,
      flags: [`met-${visitor}`, `known-${visitor}`, `${visitor}-taught-said`, ...(shown ? ['exchange-shown'] : [])],
      // made well this minute, so his talk is of nothing else first (ft_1_73)
      helped: { [visitor]: { rounds: 0, wellOn: new Date().toLocaleDateString('sv') } },
      met: { [visitor]: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } } },
    });
  }, { learned: [...learnedPieces], shown, levels, visitor });
}

async function openExchange(page: Page, shown = true, learnedPieces: readonly string[] = LEARNED, levels: Record<string, number> | null = null): Promise<void> {
  await seedStudent(page, shown, learnedPieces, levels);
  await page.evaluate((k) => { window.__game.scene.stop('menu'); window.__game.scene.start(k); }, knoll);
  await askForExchange(page);
}

/** The student's own way from the pieces to the knoll: the room, its door, the map of Keri. */
async function walkToKnoll(page: Page): Promise<void> {
  await clickButton(page, 'menu', await menuButton(page, 'Back'));
  await waitForScene(page, 'profile');
  await expect.poll(() => sceneButton(page, 'profile', 'Door')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
  await waitForScene(page, 'keriMap');
  await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', 'Grassy knoll'));
}

/** On the knoll: the visitor's talk (Puuvaim's) to its exchange, once the generator has made its questions. */
async function askForExchange(page: Page, visitor = 'puuvaim'): Promise<void> {
  await waitForScene(page, knoll);
  await letGameRun(page, 3, 50);
  expect(await page.evaluate(([k, who]) => (window.__game.scene.getScene(k!) as unknown as { talkTo(id: string): Promise<boolean> }).talkTo(who!), [knoll, visitor])).toBe(true);
  await expect.poll(() => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { makingQuestions: boolean }).makingQuestions, knoll), { timeout: 30_000 }).toBe(false);
  for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
  expect(await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { chooseTug(o: string): boolean }).chooseTug('exchange'), knoll)).toBe(true);
  for (let i = 0; i < 6 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
  await expect.poll(() => exchange(page)).not.toBeNull();
}

/** One turn: the visitor's question cut short, then the answer with `wrong` wrong keys first (C#4, or the key over it when the answer has a C#4). */
async function turn(page: Page, wrong: number): Promise<ExchangeView> {
  await expect.poll(async () => (await exchange(page))?.who).toBe('visitor');
  const before = (await exchange(page))!.turn;
  const asked = (await exchange(page))!.pair;
  await endPhrase(page);
  await expect.poll(async () => (await exchange(page))?.who).toBe('student');
  expect((await exchange(page))!.token).toBe('whole');
  // the first note is lit and the token stands over it before any key
  expect(await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { exchange: { tokenImages: unknown[] } }).exchange.tokenImages.length, knoll)).toBeGreaterThan(0);
  const keys = await answerKeys(page);
  await playWithVirtualPiano(page, Array.from({ length: wrong }, () => (keys.includes(61) ? 63 : 61)));
  if (wrong > 0) expect((await exchange(page))!.token).toBe(wrong === 1 ? 'cracked' : 'visitor');
  await playWithVirtualPiano(page, keys);
  await expect.poll(async () => (await exchange(page))?.turn ?? before + 1).toBe(before + 1);
  // while the count is said the staff still shows the pair just answered
  const after = await exchange(page);
  if (after?.fact) expect(after.staffPair).toBe(asked);
  return (await exchange(page)) ?? ({ turn: before + 1 } as ExchangeView);
}

/** The top line of the exchange's staff on the screen. */
const staffTop = (page: Page): Promise<number> =>
  page.evaluate((k) => {
    const { staff } = (window.__game.scene.getScene(k) as unknown as { exchange: { staff: { view: { origin: { y: number } }; layout: { systems: { topLineY: number }[] } } } }).exchange;
    return staff.view.origin.y + staff.layout.systems[0]!.topLineY;
  }, knoll);

/** The day's warm-up (ft_1_52 rule 4): the pair as written, then changed, both cut short; the changed half echoed with a wrong key first. */
async function warmUp(page: Page): Promise<void> {
  const tops: number[] = [];
  for (const stage of ['plain', 'changed'] as const) {
    await expect.poll(async () => { const now = await exchange(page); return [now?.warmUp, now?.who]; }).toEqual([stage, 'visitor']);
    tops.push(await staffTop(page));
    await endPhrase(page);
  }
  await expect.poll(async () => { const now = await exchange(page); return [now?.warmUp, now?.who]; }).toEqual(['echo', 'student']);
  // the staff stands still between the two playings, so only the changed note moves
  expect(tops[1]).toBeCloseTo(tops[0]!, 3);
  const keys = await answerKeys(page);
  await playWithVirtualPiano(page, [keys.includes(61) ? 63 : 61, ...keys]);
  await expect.poll(async () => (await exchange(page))?.fact).toBe(`${keys.length - 1}/${keys.length}`);
  // nothing at stake: no token by the cursor, none won or lost, and the first question comes next
  await expect.poll(async () => (await exchange(page))?.warmUp).toBeNull();
  expect(await exchange(page)).toMatchObject({ turn: 0, student: 0, visitor: 0, token: null });
}

const book = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { bookState: { spread: number; spreads: number; heard: string[]; mine: string[]; playing: string | null; fact: string | null } | null }).bookState, knoll);

test.describe('the phrase book in the backpack (ft_1_22.AC13)', () => {
  test('ft_1_22.AC13 the book opens from the backpack with the learned pieces\' pairs as mine; a pair pressed is played whole and kept as practice', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await page.evaluate(async (learned) => {
      const { profiles } = window.__game.registry.get('context');
      for (const piece of learned) await profiles.saveLearnProgress(piece, { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z' });
    }, LEARNED);
    // from the menu to the knoll, as the student goes
    await page.evaluate((k) => { window.__game.scene.stop('menu'); window.__game.scene.start(k); }, knoll);
    await waitForScene(page, knoll);
    await expect.poll(() => sceneButton(page, knoll, 'Backpack')).toBeGreaterThanOrEqual(0);
    await pressInPanel(page, knoll, 'Backpack', 'Phrase book');
    await expect.poll(() => book(page)).not.toBeNull();
    const open = (await book(page))!;
    // a question and answer carries the home mark over its answer's last note, a pair that goes on none (d362)
    const homes = await page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { children: { list: { name: string; list?: { name: string }[] }[] } }).children.list.flatMap((o) => [o, ...(o.list ?? [])]).filter((o) => o.name === 'bookHome').length);
    expect(homes).toBeGreaterThan(0);
    // learned pieces' pairs are mine from the day they were learned (ft_1_22.AC11)
    expect(open.heard).toEqual([]);
    // the pages turn with the arrow keys: every pair of the four pieces is in the book
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/book-pairs.png` });
    const mine = [...open.mine];
    for (let i = 1; i < open.spreads; i++) {
      await page.keyboard.press('ArrowRight');
      await expect.poll(async () => (await book(page))?.spread).toBe(i);
      mine.push(...(await book(page))!.mine);
    }
    expect(mine.length).toBeGreaterThanOrEqual(5);
    for (let i = 1; i < open.spreads; i++) await page.keyboard.press('ArrowLeft');
    await expect.poll(async () => (await book(page))?.spread).toBe(0);
    const pair = open.mine.find((p) => p.startsWith('au-clair-de-la-lune'))!;
    await page.evaluate(({ k, p }) => (window.__game.scene.getScene(k) as unknown as { openBookPair(p: string): void }).openBookPair(p), { k: knoll, p: pair });
    await expect.poll(async () => (await book(page))?.playing).toBe(pair);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/book-pair-played.png` });
    // the student plays the pair whole: question and answer
    const keys = await page.evaluate((k) => ((window.__game.scene.getScene(k) as unknown as { bookPhrase: { notes: { midi: number }[] } | null }).bookPhrase?.notes ?? []).map((n) => n.midi), knoll);
    expect(keys.length).toBeGreaterThan(4);
    await playWithVirtualPiano(page, keys);
    await expect.poll(async () => (await book(page))?.fact).toBe(`${keys.length}/${keys.length}`);
    await expect.poll(async () => (await book(page))?.playing, { timeout: 5_000 }).toBeNull();
    // its bars are practice of the piece
    const bars = () => page.evaluate(() => (window.__game.registry.get('context').profiles.profile.practice.bars as { pieceId: string }[]).filter((b) => b.pieceId === 'au-clair-de-la-lune').length);
    await expect.poll(bars).toBeGreaterThan(0);
    // Back (the corner door) while a pair is played leaves the pair with its finished bars kept, and the book stays open
    const before = await bars();
    await page.evaluate(({ k, p }) => (window.__game.scene.getScene(k) as unknown as { openBookPair(p: string): void }).openBookPair(p), { k: knoll, p: pair });
    await expect.poll(async () => (await book(page))?.playing).toBe(pair);
    await playWithVirtualPiano(page, keys.slice(0, 5));
    await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { back(): void }).back(), knoll);
    await expect.poll(async () => (await book(page))?.playing).toBeNull();
    await expect.poll(bars).toBeGreaterThan(before);
    await page.keyboard.press('Escape');
    await expect.poll(() => book(page)).toBeNull();
    expectNoErrors(errors);
  });
});

/** Three tunes taught by two characters, the first of them played whole with no wrong key days after it was taught. */
async function seedTaught(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const { profiles, pieces } = window.__game.registry.get('context'), id = profiles.profile.id, world = (await profiles.worldOf(id))!;
    const met = (taughtOn: Record<string, string>) => ({ firstDay: '1998-11-10', lastDay: '1998-11-12', taught: Object.keys(taughtOn), taughtOn, tugs: { won: 0, lost: 0, bestLevel: 0 } });
    await profiles.saveWorld(id, { ...world, flags: ['met-puuvaim', 'known-puuvaim'], met: { puuvaim: met({ 'little-steps': '1998-11-10', 'both-hands': '1998-11-12' }), fisherman: met({ 'fisherman-1': '1998-11-12' }) } });
    // the first of them played whole with no wrong key, days after it was taught
    const bars = pieces.find('little-steps').chart.bars.length as number;
    profiles.profile.practice = { bars: Array.from({ length: bars }, (_, bar) => ({ at: new Date(1998, 10, 15, 11, 0, bar * 3).toISOString(), pieceId: 'little-steps', bar, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [] })) };
  });
}

/** From the menu to the knoll, and its backpack's phrase book. */
async function openTheBook(page: Page): Promise<void> {
  await page.evaluate((k) => { window.__game.scene.stop('menu'); window.__game.scene.start(k); }, knoll);
  await waitForScene(page, knoll);
  await expect.poll(() => sceneButton(page, knoll, 'Backpack')).toBeGreaterThanOrEqual(0);
  await pressInPanel(page, knoll, 'Backpack', 'Phrase book');
}

test.describe('the tunes the characters taught, in the phrase book (ft_1_22.AC18)', () => {
  test('ft_1_22.AC18 each stands first in the book with its teacher\'s face, mine once played clean on a later day; pressed, the piano opens on it, and Back leads to the place again', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&now=1998-11-20T12:00:00&wind=1');
    await seedTaught(page);
    await openTheBook(page);
    await expect.poll(() => book(page)).toMatchObject({ spread: 0, heard: ['puuvaim:both-hands', 'fisherman:fisherman-1'], mine: ['puuvaim:little-steps'], playing: null });
    const drawn = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { children: { list: { name: string; list?: { name: string; getBounds(): { centerX: number; centerY: number } }[] }[] } }).children.list.flatMap((o) => o.list ?? []).filter((o) => o.name === 'bookFace').map((o) => { const b = o.getBounds(); return { x: b.centerX, y: b.centerY }; }), knoll);
    const faces = await drawn();
    expect(faces).toHaveLength(3);
    // a long title stands on two lines, clear of the open music book
    const { ends, starts } = await page.evaluate((k) => {
      const all = (window.__game.scene.getScene(k) as unknown as { children: { list: { name: string; list?: { name: string; text?: string; x: number; displayWidth: number }[] }[] } }).children.list.flatMap((o) => o.list ?? []);
      const long = all.find((o) => o.name === 'bookTitle' && o.text?.startsWith('Row'))!;
      return { ends: long.x + long.displayWidth, starts: Math.min(...all.filter((o) => o.name === 'bookPlay').map((o) => o.x)) };
    }, knoll);
    expect(ends).toBeLessThan(starts);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/taught-tunes.png` });
    // a press on the first tune, by its teacher's face
    const canvas = (await page.locator('canvas').first().boundingBox())!, zoom = canvas.width / (await page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { scale: { width: number } }).scale.width));
    await page.mouse.click(canvas.x + faces[0]!.x * zoom, canvas.y + faces[0]!.y * zoom);
    await waitForScene(page, 'practice');
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { fullChart: { id: string } }).fullChart.id)).toBe('both-hands');
    await clickButton(page, 'practice', await sceneButton(page, 'practice', 'Back'));
    await waitForScene(page, knoll);
    // the book lies open again
    await expect.poll(() => book(page)).toMatchObject({ spread: 0, mine: ['puuvaim:little-steps'] });
    // a tune played to its end: the score screen, whose way back is Keri too
    await page.evaluate(({ k, p }) => (window.__game.scene.getScene(k) as unknown as { openBookPair(p: string): void }).openBookPair(p), { k: knoll, p: 'puuvaim:little-steps' });
    await waitForScene(page, 'practice');
    await letGameRun(page, 5, 200);
    await playWithVirtualPiano(page, LITTLE_STEPS);
    await clickButton(page, 'practice', await sceneButton(page, 'practice', 'Back'));
    await waitForScene(page, 'results');
    await expect.poll(() => sceneButton(page, 'results', 'Back to the phrase book')).toBeGreaterThanOrEqual(0);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/taught-results.png` });
    await clickButton(page, 'results', await sceneButton(page, 'results', 'Back to the phrase book'));
    await waitForScene(page, knoll);
    await expect.poll(async () => (await book(page))?.mine).toEqual(['puuvaim:little-steps']);
    expectNoErrors(errors);
  });

  test('ft_1_22.AC18 a taught tune not learned yet opens in learning, and once learned leads back to the place', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&learn=1&now=1998-11-20T12:00:00&wind=1');
    await seedTaught(page);
    await openTheBook(page);
    await expect.poll(async () => (await book(page))?.heard).toContain('puuvaim:both-hands');
    await page.evaluate(({ k, p }) => (window.__game.scene.getScene(k) as unknown as { openBookPair(p: string): void }).openBookPair(p), { k: knoll, p: 'puuvaim:both-hands' });
    await waitForScene(page, 'practice');
    const practice = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { learn: unknown }).learn !== null);
    await expect.poll(practice).toBe(true);
    // as the last bar's learning ends (ft_1_32.AC22)
    await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { afterLearned(): void }).afterLearned());
    await waitForScene(page, knoll);
    expectNoErrors(errors);
  });
});

test.describe('the phrase book in the room (ft_1_22.AC20)', () => {
  const inRoom = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { bookState: { spread: number; spreads: number; heard: string[]; mine: string[]; playing: string | null } | null }).bookState);
  /** The book's things of one name on the screen, each with its bounds. */
  const drawn = (page: Page, name: string) => page.evaluate((name) => (window.__game.scene.getScene('profile') as unknown as { children: { list: { name: string; list?: { name: string; getBounds?(): { centerX: number; centerY: number } }[] }[] } }).children.list.flatMap((o) => o.list ?? []).filter((o) => o.name === name).map((o) => { const b = o.getBounds?.() ?? { centerX: 0, centerY: 0 }; return { x: b.centerX, y: b.centerY }; }), name);

  test('ft_1_22.AC20 the book opens from the room\'s backpack: what the pointer is on lights up, a pair is played over the room, and a tune opened at the piano leads back to the book', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&now=1998-11-20T12:00:00&wind=1');
    await seedTaught(page);
    await page.evaluate(async (learned) => {
      const { profiles } = window.__game.registry.get('context');
      for (const piece of learned) await profiles.saveLearnProgress(piece, { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z' });
    }, LEARNED);
    // from the menu to the room, as the student goes
    await clickButton(page, 'menu', await menuButton(page, 'Back'));
    await waitForScene(page, 'profile');
    await expect.poll(() => sceneButton(page, 'profile', 'Backpack')).toBeGreaterThanOrEqual(0);
    await letGameRun(page, 5, 100);
    await pressInPanel(page, 'profile', 'Backpack', 'Phrase book');
    await expect.poll(() => inRoom(page)).toMatchObject({ spread: 0, mine: ['puuvaim:little-steps'], playing: null });
    // on to the pairs: each with its button, the question marked by one shape and the answer by another
    const { spreads } = (await inRoom(page))!;
    let turned = 0;
    while (turned < spreads - 1 && (await drawn(page, 'bookPairPlay')).length === 0) {
      await page.keyboard.press('ArrowRight');
      turned += 1;
      await expect.poll(async () => (await inRoom(page))?.spread).toBe(turned);
    }
    const plays = await drawn(page, 'bookPairPlay');
    expect(plays.length).toBeGreaterThan(0);
    expect(await drawn(page, 'bookQuestion')).toHaveLength(plays.length);
    expect(await drawn(page, 'bookAnswer')).toHaveLength(plays.length);
    // what a press would open is lit under the pointer, and nothing beside it
    const canvas = (await page.locator('canvas').first().boundingBox())!, zoom = canvas.width / (await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { scale: { width: number } }).scale.width));
    const at = (p: { x: number; y: number }) => [canvas.x + p.x * zoom, canvas.y + p.y * zoom] as const;
    await page.mouse.move(...at(plays[0]!));
    await expect.poll(() => drawn(page, 'bookRing')).toHaveLength(1);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/book-in-the-room.png` });
    await page.mouse.move(canvas.x + 5, canvas.y + canvas.height - 5);
    await expect.poll(() => drawn(page, 'bookRing')).toHaveLength(0);
    // its button pressed, the pair is played over the room and kept as practice
    await page.mouse.click(...at(plays[0]!));
    await expect.poll(async () => (await inRoom(page))?.playing).not.toBeNull();
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/book-played-in-the-room.png` });
    const keys = await page.evaluate(() => ((window.__game.scene.getScene('profile') as unknown as { bookPhrase: { notes: { midi: number }[] } | null }).bookPhrase?.notes ?? []).map((n) => n.midi));
    const bars = () => page.evaluate(() => (window.__game.registry.get('context').profiles.profile.practice.bars as unknown[]).length);
    const before = await bars();
    await playWithVirtualPiano(page, keys);
    await expect.poll(bars).toBeGreaterThan(before);
    await expect.poll(async () => (await inRoom(page))?.playing, { timeout: 5_000 }).toBeNull();
    // back to the tunes; one pressed opens the piano, and its Back opens the book here again
    for (let i = turned; i > 0; i--) await page.keyboard.press('ArrowLeft');
    await expect.poll(async () => (await inRoom(page))?.spread).toBe(0);
    await page.mouse.click(...at((await drawn(page, 'bookFace'))[0]!));
    await waitForScene(page, 'practice');
    await clickButton(page, 'practice', await sceneButton(page, 'practice', 'Back'));
    await waitForScene(page, 'profile');
    await expect.poll(() => inRoom(page)).toMatchObject({ spread: 0, mine: ['puuvaim:little-steps'] });
    // Esc closes it, and the room is the student's again
    await page.keyboard.press('Escape');
    await expect.poll(() => inRoom(page)).toBeNull();
    await expect.poll(() => sceneButton(page, 'profile', 'Backpack')).toBeGreaterThanOrEqual(0);
    expectNoErrors(errors);
  });
});

test.describe('the backpack in a place (ft_1_20 rule 2)', () => {
  test('ft_1_20.AC20 a backpack opened before the place draws itself again stays open with what it holds now', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await seedStudent(page, true, LEARNED, null);
    await page.evaluate((k) => { window.__game.scene.stop('menu'); window.__game.scene.start(k); }, knoll);
    await waitForScene(page, knoll);
    await expect.poll(() => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { world: unknown }).world !== null, knoll)).toBe(true);
    await letGameRun(page, 3, 50);
    await clickButton(page, knoll, await sceneButton(page, knoll, 'Backpack'));
    const opened = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { menu: { backpack?: boolean } | null }).menu?.backpack === true, knoll);
    expect(await opened()).toBe(true);
    // the redraw of a save read late
    await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { redraw(): void }).redraw(), knoll);
    expect(await opened()).toBe(true);
    expect(await sceneButton(page, knoll, 'Phrase book')).toBeGreaterThanOrEqual(0);
    await page.keyboard.press('Escape');
    expect(await opened()).toBe(false);
    expectNoErrors(errors);
  });
});

/** The answer's keys by their steps: a step may be a chord. */
const answerSteps = (page: Page): Promise<number[][]> => page.evaluate((k) => {
  const { notes } = (window.__game.scene.getScene(k) as unknown as { exchangePhrase: { notes: { midi: number; tick: number }[] } }).exchangePhrase;
  return [...new Set(notes.map((n) => n.tick))].sort((a, b) => a - b).map((tick) => notes.filter((n) => n.tick === tick).map((n) => n.midi));
}, knoll);

/** The again button of a lost exchange, pressed with the mouse. */
async function pressAgain(page: Page): Promise<void> {
  const at = await page.evaluate((k) => {
    const scene = window.__game.scene.getScene(k) as unknown as { scale: { width: number }; children: { list: { list?: { name: string; getBounds(): { centerX: number; centerY: number } }[] }[] } };
    const { centerX, centerY } = scene.children.list.flatMap((o) => o.list ?? []).find((o) => o.name === 'exchangeAgainPress')!.getBounds();
    return { x: centerX, y: centerY, width: scene.scale.width };
  }, knoll);
  const canvas = (await page.locator('canvas').first().boundingBox())!, zoom = canvas.width / at.width;
  await page.mouse.click(canvas.x + at.x * zoom, canvas.y + at.y * zoom);
}

const shot = async (page: Page, name: string) => { if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` }); };

/** The knoll with one visitor whose exchange is won or lost by the test: its first question answered with no wrong key, so its move comes next. */
async function toItsMove(page: Page, visitor: string, seen: boolean): Promise<void> {
  await seedStudent(page, true, LEARNED, null, visitor);
  if (seen) await page.evaluate(async (flags) => {
    const { profiles } = window.__game.registry.get('context'), world = await profiles.worldOf(profiles.profile.id);
    await profiles.saveWorld(profiles.profile.id, { ...world, flags: [...world.flags, ...flags] });
  }, ['lead', 'whole', 'known', 'heard', 'ahead', 'onward'].map((m) => `exchange-shown-${m}`));
  await page.evaluate((k) => { window.__game.scene.stop('menu'); window.__game.scene.start(k); }, knoll);
  await askForExchange(page, visitor);
  await turn(page, 0);
}

test.describe('each character\'s own move after a clean answer (ft_1_21.AC37)', () => {
  for (const [visitor, move] of [['fiddler', 'lead'], ['accordionist', 'whole']] as const) {
    test(`ft_1_21.AC37 the ${visitor}: the student begins, and the character plays after them`, async ({ page }) => {
      const errors = await openGame(page, '?device=virtual&actors=1');
      await toItsMove(page, visitor, true);
      await expect.poll(async () => { const now = await exchange(page); return [now?.move, now?.who, now?.fact]; }).toEqual([move, 'student', null]);
      await shot(page, `move-${move}-student`);
      await playWithVirtualPiano(page, await answerKeys(page));
      await expect.poll(async () => { const now = await exchange(page); return [now?.replaying, now?.turn, now?.student]; }).toEqual([true, 2, 2]);
      await shot(page, `move-${move}-visitor`);
      await endPhrase(page);
      // the next one after another clean answer, begun by the student again; a wrong key, and the one after is asked plainly
      await expect.poll(async () => { const now = await exchange(page); return [now?.move, now?.who, now?.fact]; }, { timeout: 10_000 }).toEqual([move, 'student', null]);
      const keys = await answerKeys(page), wrong = keys.includes(61) ? 63 : 61;
      await playWithVirtualPiano(page, [wrong, wrong, ...keys]);
      await expect.poll(async () => (await exchange(page))?.replaying).toBe(true);
      await endPhrase(page);
      await expect.poll(async () => { const now = await exchange(page); return [now?.move, now?.who]; }, { timeout: 10_000 }).toEqual([null, 'visitor']);
      await page.keyboard.press('Escape');
      await expect.poll(() => exchange(page)).toBeNull();
      expect(await page.evaluate(() => (window.__game.registry.get('context').profiles.profile.exchanges ?? []).at(-1).turns.map((t: { move?: string }) => t.move ?? null))).toEqual([null, move, move]);
      expectNoErrors(errors);
    });
  }

  for (const [visitor, move] of [['technician', 'known'], ['birdwatcher', 'heard']] as const) {
    test(`ft_1_21.AC37 the ${visitor}: two answers are written, and the first key chooses; the other one's costs one wrong key`, async ({ page }) => {
      const errors = await openGame(page, '?device=virtual&actors=1');
      await toItsMove(page, visitor, true);
      await expect.poll(async () => { const now = await exchange(page); return [now?.move, now?.who]; }).toEqual([move, 'visitor']);
      await endPhrase(page);
      await expect.poll(async () => (await exchange(page))?.who).toBe('student');
      expect((await exchange(page))!.choice).toBeNull();
      await shot(page, `move-${move}-open`);
      const fork = await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { exchange: { moved: { other: { fork: { step: number; right: number[]; other: number[] } } } } }).exchange.moved.other.fork, knoll);
      const steps = await answerSteps(page), keys = steps.flat(), before = steps.slice(0, fork.step).flat().length;
      await playWithVirtualPiano(page, [...keys.slice(0, before), fork.other[0]!]);
      expect(await exchange(page)).toMatchObject({ choice: 'other', token: 'cracked' });
      await shot(page, `move-${move}-wrong`);
      await playWithVirtualPiano(page, keys.slice(before));
      await expect.poll(async () => { const now = await exchange(page); return [now?.turn, now?.student]; }).toEqual([2, 2]);
      await page.keyboard.press('Escape');
      expectNoErrors(errors);
    });
  }

  test('ft_1_21.AC37 the Tartu student: the note to play goes dark, all but the first, and a wrong key lights it again', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await toItsMove(page, 'scholar', true);
    await expect.poll(async () => { const now = await exchange(page); return [now?.move, now?.who]; }).toEqual(['ahead', 'visitor']);
    await endPhrase(page);
    await expect.poll(async () => (await exchange(page))?.who).toBe('student');
    const dark = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { exchange: { staff: { view: { hidden: Set<number> } } } }).exchange.staff.view.hidden.size, knoll);
    expect(await dark()).toBe(0);
    const steps = await answerSteps(page), keys = steps.flat();
    await playWithVirtualPiano(page, steps[0]!);
    expect(await dark()).toBe(steps[1]!.length);
    await shot(page, 'move-ahead-dark');
    await playWithVirtualPiano(page, [keys.includes(61) ? 63 : 61]);
    expect(await dark()).toBe(0);
    await playWithVirtualPiano(page, steps.slice(1).flat());
    await expect.poll(async () => { const now = await exchange(page); return [now?.turn, now?.student]; }).toEqual([2, 2]);
    await page.keyboard.press('Escape');
    expectNoErrors(errors);
  });

  test('ft_1_21.AC37 the traveler: breaks off after the first bar, and the student plays on to the end', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await toItsMove(page, 'traveller', true);
    await expect.poll(async () => { const now = await exchange(page); return [now?.move, now?.who]; }).toEqual(['onward', 'visitor']);
    await shot(page, 'move-onward-visitor');
    await endPhrase(page);
    await expect.poll(async () => (await exchange(page))?.who).toBe('student');
    await shot(page, 'move-onward-student');
    await playWithVirtualPiano(page, await answerKeys(page));
    await expect.poll(async () => { const now = await exchange(page); return [now?.turn, now?.student]; }).toEqual([2, 2]);
    await page.keyboard.press('Escape');
    expectNoErrors(errors);
  });

  test('ft_1_21.AC27 Kiur plays a move once, the first time it comes, then the student has the same turn', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = await openGame(page, '?device=virtual&actors=1');
    await toItsMove(page, 'fiddler', false);
    await expect.poll(async () => { const now = await exchange(page); return [now?.move, now?.showing]; }).toEqual(['lead', true]);
    await expect.poll(async () => (await exchange(page))?.replaying, { timeout: 20_000 }).toBe(true);
    await endPhrase(page);
    await expect.poll(async () => { const now = await exchange(page); return [now?.move, now?.showing, now?.who, now?.turn]; }).toEqual(['lead', false, 'student', 1]);
    expect(await page.evaluate(async () => { const { profiles } = window.__game.registry.get('context'); return ((await profiles.worldOf(profiles.profile.id)).flags as string[]).includes('exchange-shown-lead'); })).toBe(true);
    await page.keyboard.press('Escape');
    expectNoErrors(errors);
  });
});

test.describe('the exchange in the knoll (ft_1_21)', () => {
  test('ft_1_21.AC26 the exchange opens from Puuvaim\'s talk, is lost with two wrong keys an answer and won with clean ones; ft_1_21.AC28 both are kept', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openExchange(page);
    // a lost one: every answer with two wrong keys sends the token to the visitor
    const first = await turn(page, 2);
    expect(first).toMatchObject({ visitor: 1, student: 0 });
    // the count after the answer: notes right first try of the notes (d312)
    expect(first.fact).toMatch(/^\d+\/\d+$/);
    await turn(page, 2);
    await turn(page, 2);
    // its result stands, kept already, with the again button on the picture; one press on it and the visitor asks again
    await expect.poll(async () => (await exchange(page))?.done).toBe('lost');
    await expect.poll(() => page.evaluate(() => (window.__game.registry.get('context').profiles.profile.exchanges ?? []).length)).toBe(1);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/lost-again.png` });
    // a press beside the button leaves the result standing
    await page.mouse.click(400, 300);
    expect((await exchange(page))?.done).toBe('lost');
    await pressAgain(page);
    await expect.poll(async () => { const now = await exchange(page); return [now?.turn, now?.who, now?.done]; }).toEqual([0, 'visitor', undefined]);
    expect(await activeScenes(page)).toContain(knoll);
    // and won: one wrong key cracks the token but keeps it
    expect((await turn(page, 1))).toMatchObject({ student: 1 });
    await turn(page, 0);
    await turn(page, 0);
    await expect.poll(() => exchange(page)).toBeNull();
    const kept = await page.evaluate(async (k) => {
      const { profiles } = window.__game.registry.get('context');
      // the record is saved first, the prize and the pairs after it: the scene waits for both before it closes, so does the test
      await (window.__game.scene.getScene(k) as unknown as { keeping: Promise<void> }).keeping;
      const world = await profiles.worldOf(profiles.profile.id);
      return { exchanges: (profiles.profile.exchanges ?? []) as { outcome: string; xp: number }[], items: world.items as string[], pairs: Object.keys(world.pairs ?? {}).length };
    }, knoll);
    expect(kept.exchanges.map((e) => e.outcome)).toEqual(['lost', 'won']);
    expect(kept.exchanges.every((e) => e.xp > 0)).toBe(true);
    // the won exchange gives the first rung of Puuvaim's ladder
    expect(kept.items).toEqual(['oak-leaf']);
    expect(kept.pairs).toBeGreaterThanOrEqual(3);
    expectNoErrors(errors);
  });

  test('ft_1_21.AC27 Kiur shows the exchange, playing both sides: a wrong key cracks the token, a second gives it away; a key ends the showing after its first moment, and only one played out is marked shown', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&actors=1');
    const shown = () => page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      return ((await profiles.worldOf(profiles.profile.id)).flags as string[]).includes('exchange-shown');
    });
    await openExchange(page, false);
    expect(await exchange(page)).toMatchObject({ showing: true, who: 'visitor', turn: 0 });
    // a stray key in its first moment does not end it (the showing's clock set to its start, as the test's machine may be slow)
    await page.evaluate((k) => { const s = window.__game.scene.getScene(k) as unknown as { exchange: { showBegan: number }; time: { now: number } }; s.exchange.showBegan = s.time.now; }, knoll);
    await playWithVirtualPiano(page, [61]);
    expect((await exchange(page))?.showing).toBe(true);
    await endPhrase(page);
    // Kiur plays the answer himself: no key of the student's
    await expect.poll(async () => (await exchange(page))?.token, { timeout: 10_000 }).toBe('cracked');
    await expect.poll(async () => (await exchange(page))?.visitor, { timeout: 10_000 }).toBe(1);
    expect(await answerKeys(page)).toEqual([]);
    // a key ends the showing: the exchange begins from its first question, nothing counted, and it will be shown again
    await playWithVirtualPiano(page, [61]);
    await expect.poll(async () => (await exchange(page))?.showing).toBe(false);
    expect(await exchange(page)).toMatchObject({ who: 'visitor', turn: 0, visitor: 0, student: 0 });
    await turn(page, 0);
    expect(await exchange(page)).toMatchObject({ student: 1, showing: false });
    expect(await shown()).toBe(false);
    // the next exchange shows it again; played to its end it is marked shown
    await page.keyboard.press('Escape');
    await expect.poll(() => exchange(page)).toBeNull();
    await askForExchange(page);
    expect((await exchange(page))?.showing).toBe(true);
    await endPhrase(page);
    await expect.poll(async () => (await exchange(page))?.showing, { timeout: 30_000 }).toBe(false);
    await expect.poll(shown).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_15.AC9 palms on the keys bring Kiur to the door over the exchange: Back has the question asked again with nothing counted, the door leads to the room', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openExchange(page);
    const bash = () => page.evaluate(() => {
      const keys = Array.from({ length: 11 }, (_, i) => 36 + i);
      for (const m of keys) window.__virtualDevice!.press(m, 100);
      for (const m of keys) window.__virtualDevice!.release(m);
    });
    await endPhrase(page);
    await expect.poll(async () => (await exchange(page))?.who).toBe('student');
    await bash();
    await waitForScene(page, 'kiurDoor');
    // Esc at the door is the door's: the exchange stays
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await activeScenes(page)).includes('kiurDoor')).toBe(false);
    await expect.poll(async () => (await exchange(page))?.who).toBe('visitor');
    expect(await exchange(page)).toMatchObject({ turn: 0, visitor: 0, student: 0 });
    await turn(page, 0);
    expect(await exchange(page)).toMatchObject({ turn: 1, student: 1 });
    await expect.poll(async () => (await exchange(page))?.who).toBe('visitor');
    await bash();
    await waitForScene(page, 'kiurDoor');
    await clickButton(page, 'kiurDoor', await sceneButton(page, 'kiurDoor', 'Out the door'));
    await waitForScene(page, 'profile');
    // what was played is kept
    expect(await page.evaluate(() => (window.__game.registry.get('context').profiles.profile.exchanges ?? []).at(-1)?.turns.length)).toBe(1);
    expectNoErrors(errors);
  });

  test('ft_1_21.AC24 a student who learned the three easiest pieces that give pairs reaches the exchange (d362: three pairs open it)', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openExchange(page, true, ['chord-steps', 'pebble-hop', 'cave-rumble']);
    expect(await exchange(page)).toMatchObject({ who: 'visitor', turn: 0 });
    expectNoErrors(errors);
  });

  test('Esc leaves the exchange with what was played kept', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openExchange(page);
    await turn(page, 0);
    await page.keyboard.press('Escape');
    await expect.poll(() => exchange(page)).toBeNull();
    await expect.poll(() => page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      return Object.keys((await profiles.worldOf(profiles.profile.id)).pairs ?? {}).length;
    })).toBe(1);
    // ft_1_21.AC29 the answer's bars are practice of its piece: in the practice log
    expect(await page.evaluate(() => (window.__game.registry.get('context').profiles.profile.practice.bars as unknown[]).length)).toBeGreaterThan(0);
    expectNoErrors(errors);
  });

  test('ft_1_21.AC36 keys pressed while the visitor plays are counted, and a left exchange is kept as left', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openExchange(page);
    await expect.poll(async () => (await exchange(page))?.who).toBe('visitor');
    // two keys over the visitor's question: out of turn, never judged
    await playWithVirtualPiano(page, [61, 61]);
    await turn(page, 0);
    await page.keyboard.press('Escape');
    await expect.poll(() => exchange(page)).toBeNull();
    const kept = await page.evaluate(() => (window.__game.registry.get('context').profiles.profile.exchanges ?? []) as { outcome: string; turns: { outOfTurn?: number }[] }[]);
    expect(kept.map((e) => e.outcome)).toEqual(['left']);
    expect(kept[0]!.turns[0]!.outOfTurn).toBe(2);
    expectNoErrors(errors);
  });

  test('ft_1_52.AC7 ft_1_52.AC8 from the menu to the oak spirit\'s exchange: a warm-up first, once a day; both made questions one level ahead of the student, lost once, won once, the level shown', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&actors=1');
    await seedStudent(page, true, LEARNED, { intervals: 4, 'reading-c4': 4, 'reading-g4': 2, values: 3 });
    // the student's own way: the menu's door to Keri, the knoll on the map
    await walkToKnoll(page);
    await askForExchange(page);
    const seen: (string | null)[] = [];
    const play = async (wrong: number) => {
      await expect.poll(async () => (await exchange(page))?.who).toBe('visitor');
      const { made, level, pair } = (await exchange(page))!;
      expect(level).toBe(4);
      expect(made !== null).toBe(pair!.startsWith('made-intervals-'));
      seen.push(made);
      await turn(page, wrong);
    };
    await warmUp(page);
    // lost: two wrong keys an answer
    for (let i = 0; i < 3; i++) await play(2);
    await expect.poll(async () => (await exchange(page))?.done).toBe('lost');
    // asked again and won on the same questions, one token given away so every question is met
    await pressAgain(page);
    await expect.poll(async () => { const now = await exchange(page); return [now?.turn, now?.done]; }).toEqual([0, undefined]);
    expect((await exchange(page))!.warmUp).toBeNull();
    for (const wrong of [2, 2, 0, 0, 0]) await play(wrong);
    await expect.poll(() => exchange(page)).toBeNull();
    // the student starts on a pair of their own; of the five, two are made, both at the next level
    expect(seen.slice(0, 3)).toEqual(seen.slice(3, 6));
    expect([seen[3], seen.slice(3).filter((m) => m !== null)]).toEqual([null, ['next', 'next']]);
    const kept = await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const world = await profiles.worldOf(profiles.profile.id);
      const { record } = await (profiles.knowledge() as Promise<{ record?: { items: Record<string, unknown> } }>);
      return { asked: Object.keys(record?.items ?? {}), outcomes: (profiles.profile.exchanges as { outcome: string }[]).map((e) => e.outcome), made: (profiles.profile.exchanges as { turns: { made?: unknown }[] }[]).at(-1)!.turns.flatMap((t) => (t.made ? [t.made] : [])), items: world.items as string[], pairs: Object.keys(world.pairs ?? {}), practised: (profiles.profile.practice.bars as { pieceId: string }[]).map((b) => b.pieceId) };
    });
    expect(kept.outcomes).toEqual(['lost', 'won']);
    // each made question is kept with what it was made at (core_22 rule 22) and in whose voice (ft_1_70 rule 2)
    const voiced = { voice: 'oak-spirit', voiceShare: VOICE_RULES.share };
    expect(kept.made).toEqual([{ ladder: 'intervals', level: 5, ...voiced }, { ladder: 'intervals', level: 5, ...voiced }]);
    // the rung of level 4 is the second (rule 5); made pairs are practice, never in the book (rule 2)
    expect(kept.items).toEqual(['acorn']);
    expect(kept.pairs.length).toBeGreaterThan(0);
    expect(kept.pairs.filter((p) => p.startsWith('made-'))).toEqual([]);
    expect(kept.practised.some((p) => p.startsWith('made-intervals-'))).toBe(true);
    expect(kept.practised.some((p) => p.startsWith('made-warm-up-'))).toBe(true);
    // the answers feed the ladder of steps and leaps like a played piece (core_22 rule 16)
    expect(kept.asked.some((item) => item.startsWith('step:'))).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_70.AC9 the fisherman met on the knoll asks note values in his own voice, with a shape to them (ft_1_82.AC15): made questions at the level of the student and the next one, won and kept', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&actors=1');
    await seedStudent(page, true, LEARNED, { intervals: 4, 'reading-c4': 4, 'reading-g4': 2, values: 3 }, 'fisherman');
    await walkToKnoll(page);
    await askForExchange(page, 'fisherman');
    // the first exchange of the day may start with a warm-up: heard twice, then its half echoed
    for (const stage of ['plain', 'changed', 'echo']) {
      if ((await exchange(page))?.warmUp !== stage) continue;
      if (stage === 'echo') await playWithVirtualPiano(page, await answerKeys(page));
      else await endPhrase(page);
      await expect.poll(async () => (await exchange(page))?.warmUp).not.toBe(stage);
    }
    const seen: (string | null)[] = [];
    for (const wrong of [2, 2, 0, 0, 0]) {
      await expect.poll(async () => (await exchange(page))?.who).toBe('visitor');
      const { made, level, pair } = (await exchange(page))!;
      expect(level).toBe(3);
      expect(await loudnessesOf(page, knoll, 'exchange')).toBeGreaterThan(1);
      expect(made !== null).toBe(pair!.startsWith('made-values-'));
      seen.push(made);
      await turn(page, wrong);
    }
    await expect.poll(() => exchange(page)).toBeNull();
    expect(seen.filter((m) => m !== null)).toEqual(['level', 'next']);
    // the record is saved first, the prize in the world right after it
    await expect.poll(() => page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      return ((await profiles.worldOf(profiles.profile.id)) as { items: string[] }).items.length;
    })).toBe(1);
    const kept = await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const [last] = (profiles.profile.exchanges as { visitor: string; outcome: string; turns: { made?: unknown }[] }[]).slice(-1);
      return { visitor: last!.visitor, outcome: last!.outcome, made: last!.turns.flatMap((t) => (t.made ? [t.made] : [])), items: ((await profiles.worldOf(profiles.profile.id)) as { items: string[] }).items };
    });
    const voiced = { voice: 'fisherman', voiceShare: VOICE_RULES.share };
    // the first rung of his prizes: level 3 of the ladder (ft_1_52 rule 5)
    expect(kept).toEqual({ visitor: 'fisherman', outcome: 'won', made: [{ ladder: 'values', level: 3, ...voiced }, { ladder: 'values', level: 4, ...voiced }], items: ['net-float'] });
    expectNoErrors(errors);
  });

  test('ft_1_52.AC10 the student from Tartu met on the knoll asks reading: a new question on each of the two hand positions that lag most, asked plainly between the book\'s own', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await openGame(page, '?device=virtual&actors=1');
    await seedStudent(page, true, LEARNED, { intervals: 5, 'reading-c4': 7, 'reading-g4': 2, 'reading-c5': 3, values: 6 }, 'scholar');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const world = await profiles.worldOf(profiles.profile.id);
      await profiles.saveWorld(profiles.profile.id, { ...world, flags: [...world.flags, 'exchange-shown-ahead'] });
    });
    await walkToKnoll(page);
    await askForExchange(page, 'scholar');
    await expect.poll(async () => (await exchange(page))?.warmUp).toBe('plain');
    await shot(page, 'reading-warm-up-plain');
    await endPhrase(page);
    await expect.poll(async () => (await exchange(page))?.warmUp).toBe('changed');
    await shot(page, 'reading-warm-up-changed');
    await endPhrase(page);
    await expect.poll(async () => (await exchange(page))?.warmUp).toBe('echo');
    await playWithVirtualPiano(page, await answerKeys(page));
    await expect.poll(async () => (await exchange(page))?.warmUp).toBeNull();
    const seen: { made: string | null; move: string | null }[] = [];
    for (const wrong of [2, 2, 0, 0, 0]) {
      await expect.poll(async () => (await exchange(page))?.who).toBe('visitor');
      const { made, level, move } = (await exchange(page))!;
      // all the reading levels held, of every position together
      expect(level).toBe(12);
      if (made && !seen.some((s) => s.made)) await shot(page, 'reading-made');
      seen.push({ made, move: move ?? null });
      await turn(page, wrong);
    }
    await expect.poll(() => exchange(page)).toBeNull();
    expect(seen.map((s) => s.made).filter((m) => m !== null)).toEqual(['next', 'next']);
    expect(seen.filter((s) => s.made && s.move)).toEqual([]);
    const kept = await page.evaluate(() => {
      const last = (window.__game.registry.get('context').profiles.profile.exchanges as { visitor: string; outcome: string; turns: { made?: { ladder: string; level: number; place: number } }[] }[]).at(-1)!;
      return { visitor: last.visitor, outcome: last.outcome, made: last.turns.flatMap((t) => (t.made ? [t.made] : [])) };
    });
    // the left hand's position not begun, then the notes across middle C or C5: each with its place on the whole ladder
    expect(kept).toEqual({ visitor: 'scholar', outcome: 'won', made: [{ ladder: 'reading-c3', level: 1, place: 8 }, { ladder: 'reading-c5', level: 4, place: 10 }] });
    expectNoErrors(errors);
  });

  test('ft_1_52.AC9 the pair that holds the wrong notes of the piece in hand is asked first, and a clean answer clears them', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await seedStudent(page, true, LEARNED, null);
    await page.evaluate((k) => { window.__game.scene.stop('menu'); window.__game.scene.start(k); }, knoll);
    await waitForScene(page, knoll);
    await letGameRun(page, 3, 50);
    // a pair that would not be asked first today, its piece in hand, with wrong notes counted on its answer's first note
    const sore = await page.evaluate(async (k) => {
      const { profiles } = window.__game.registry.get('context');
      const scene = window.__game.scene.getScene(k) as unknown as {
        exchangeQuestions(visitor: string): { questions: { pair: string }[] };
        studentPairs(): { pairs: { pair: { id: string; piece: string; answer: { bars: { from: number } } }; chart: { bars: { startTick: number }[]; notes: { tick: number }[] } }[] };
      };
      for (const { pair, chart } of scene.studentPairs().pairs) {
        await profiles.holdPiece(pair.piece);
        if (scene.exchangeQuestions('puuvaim').questions[0]!.pair === pair.id) continue;
        const bar = pair.answer.bars.from;
        const tick = chart.notes.map((n) => n.tick).filter((at) => at >= chart.bars[bar]!.startTick).sort((a, b) => a - b)[0]!;
        const progress = profiles.profile.learning[pair.piece];
        await profiles.saveLearnProgress(pair.piece, { ...progress, spots: [{ bar, tick, stage: 'notes', count: 3 }, { bar, tick, stage: 'tempo', count: 1 }] });
        return pair;
      }
      return null;
    }, knoll);
    expect(sore).not.toBeNull();
    await askForExchange(page);
    expect((await exchange(page))!.pair).toBe(sore!.id);
    await turn(page, 0);
    // the wrong notes there are played right now; the slip in time is Tempo's to clear
    await expect.poll(() => page.evaluate((piece) => (window.__game.registry.get('context').profiles.profile.learning[piece].spots as { stage: string }[]).map((s) => s.stage), sore!.piece)).toEqual(['tempo']);
    expectNoErrors(errors);
  });

  test('ft_1_52.AC6 with the form switched off for the player the exchange is the book\'s, with no level shown', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openExchange(page);
    expect(await exchange(page)).toMatchObject({ level: null, made: null });
    expectNoErrors(errors);
  });

  test('ft_1_57.AC5 a power user\'s grade 5 answers every question of the exchange, clean, and wins it', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&actors=1');
    await becomePowerUser(page);
    await openExchange(page);
    await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(5));
    // the visitor's questions cut short; every answer is the auto-player's
    await expect.poll(async () => {
      const view = await exchange(page);
      if (view?.who === 'visitor') await endPhrase(page);
      return view;
    }, { timeout: 90_000 }).toBeNull();
    const kept = await page.evaluate(() => (window.__game.registry.get('context').profiles.profile.exchanges ?? []) as { outcome: string }[]);
    expect(kept.map((e) => e.outcome)).toEqual(['won']);
    await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(null));
    expectNoErrors(errors);
  });
});

test('ft_1_89.AC12 on a short piano the answer is marked in the student\'s turn and played on the keys there are', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&actors=1');
  await setShortPiano(page, 72, 96);
  await openExchange(page);
  const marked = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { exchange: { staff: { view: { standInsShown: number } } } }).exchange.staff.view.standInsShown, knoll);
  await expect.poll(async () => (await exchange(page))?.who).toBe('visitor');
  expect(await marked()).toBe(0);
  await endPhrase(page);
  await expect.poll(async () => (await exchange(page))?.who).toBe('student');
  expect(await marked()).toBeGreaterThan(0);
  const keys = await answerKeys(page);
  const up = keys.every((midi) => midi + 12 >= 72) ? 12 : 24;
  await playWithVirtualPiano(page, keys.map((midi) => midi + up));
  await expect.poll(async () => (await exchange(page))?.turn).toBe(1);
  expect((await exchange(page))!.student).toBe(1);
  expectNoErrors(errors);
});
