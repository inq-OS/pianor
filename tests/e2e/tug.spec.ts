// Covers ft_1_21.AC2, AC4, AC5, AC7, AC8, AC15 and AC16: the tug opened from Puuvaim's conversation, over the knoll.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, becomePowerUser, buttonPoint, clickButton, expectNoErrors, letGameRun, loudnessesOf, openGame, playWithVirtualPiano, sceneButton, showMenuPageWith, waitForScene, type PageErrors } from './helpers';

interface TugView { who: 'character' | 'student' | null; turn: number; standing: number; outcome?: 'won' | 'lost' | 'left'; saying: string | null; page: number; closing: boolean; level: number; mode: 'wait' | 'tempo'; nudging: boolean; staff: { turns: number[]; notes: number } | null; live: { right: number; wrong: number } }
interface TalkState { showing: 'line' | 'student' | 'choices'; node: string }

const knoll = 'knoll';
const tug = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { tugState: TugView | null }).tugState, knoll);
const talk = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkState: TalkState | null }).talkState, knoll);
const inventory = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { bandInventory: string[] }).bandInventory, knoll);
const endPhrase = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { endTugPhrase(): void }).endTugPhrase(), knoll);
const world = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id)) as { items: string[]; met: Record<string, { tugs: { won: number; lost: number }; lastLostTug?: { piece: string } }> };
});
const tugs = (page: Page) => page.evaluate(() => (window.__game.registry.get('context').profiles.profile.tugs as { characterId: string; won: boolean; xp: number }[]));

/**
 * What the student plays in a round: the keys of the phrase that is the student's now, in order (a chord as its keys), or a
 * wrong key (C#4) for each of them. Puuvaim's first piece is Both Hands: at level 1 its first half, two phrases of two bars
 * (6 and 5 notes) that the two take in turns, swapped on each pass.
 */
type Play = 'phrase' | 'wrong' | 'neighbour' | 'letter';
const PHRASE: Play = 'phrase';
const WRONG: Play = 'wrong';

/** The keys of the student's phrase now, in the knoll (`knoll`) or in the room's practice tug (`profile`). */
const studentKeys = (page: Page, where: 'knoll' | 'profile', play: Play) =>
  page.evaluate(({ where, play }) => {
    const scene = window.__game.scene.getScene(where) as unknown as { tugPhrase?: { notes: { midi: number }[] } | null; tug?: { studentPhrase: { notes: { midi: number }[] } | null } | null };
    const phrase = where === 'knoll' ? scene.tugPhrase : scene.tug?.studentPhrase;
    // a neighbour key is a semitone up, another letter a major third up, `wrong` C#4 for every note; the cursor waits on a
    // wrong key (ft_1_21.AC34), so each wrong key is followed by the right one and the phrase still ends
    return (phrase?.notes ?? []).flatMap((n) => (play === 'phrase' ? [n.midi] : [play === 'neighbour' ? n.midi + 1 : play === 'letter' ? n.midi + 4 : 61, n.midi]));
  }, { where, play });

/** Puuvaim's level 2 piece (Greensleeves): its bars' notes, the pick-up first. */
const LEVEL_2 = { piece: 'puuvaim-3', bars: [1, 3, 3, 2, 3, 3, 3, 1] };

/**
 * `times` whole plays of a piece in the room (by default Puuvaim's first, Both Hands), each with
 * every bar right first try (`clean`), in `mode` (Tempo mode on time).
 */
async function practise(page: Page, times: number, clean = true, piece = { piece: 'both-hands', bars: [3, 3, 3, 2, 4, 4, 5, 2] }, mode: 'wait' | 'tempo' = 'wait'): Promise<void> {
  await page.evaluate(async ({ times, clean, piece, mode }) => {
    const { profiles } = window.__game.registry.get('context');
    const notes = piece.bars;
    const start = Date.now() - times * 10; // every play ended just before now
    const plays = Array.from({ length: times }, (_, n) => notes.map((count, bar) => ({
      at: new Date(start + n * 10 + bar).toISOString(), pieceId: piece.piece, bar, notes: count, firstTry: clean ? count : 0,
      timing: mode === 'tempo' ? (clean ? 100 : 0) : null, mode, tempoPercent: 100, section: null, misses: [],
    }))).flat();
    await profiles.recordBarPlays(plays);
  }, { times, clean, piece, mode });
}

/** The knoll with Puuvaim standing (`?actors=1`), his talk opened and the tug picked from his menu (after `practised` clean plays). */
async function openTug(page: Page, practised = 3): Promise<PageErrors> {
  const errors = await openGame(page, '?device=virtual&actors=1');
  await enterTug(page, practised);
  return errors;
}

/** In the open game: the knoll with Puuvaim standing, his talk opened and the tug picked (after `practised` clean plays). */
async function enterTug(page: Page, practised: number): Promise<void> {
  if (practised > 0) await practise(page, practised);
  // he offers the tug once his phrase was taught, and from the talk after the one that sent the student to practise
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context');
    const world = await profiles.worldOf(profiles.profile.id);
    await profiles.saveWorld(profiles.profile.id, {
      ...world,
      flags: ['met-puuvaim', 'puuvaim-taught-said', 'known-puuvaim'],
      met: { puuvaim: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: ['both-hands'], tugs: { won: 0, lost: 0, bestLevel: 0 } } },
    });
  });
  await page.evaluate((k) => {
    window.__game.scene.stop('menu');
    window.__game.scene.start(k);
  }, knoll);
  await waitForScene(page, knoll);
  await letGameRun(page, 3, 50);
  await pickTug(page);
}

/** Puuvaim's talk opened and "Let's take turns playing!" picked; his invitation said. */
async function pickTug(page: Page): Promise<void> {
  expect(await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkTo(id: string): Promise<boolean> }).talkTo('puuvaim'), knoll)).toBe(true);
  for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
  await page.keyboard.press('2'); // "Let's take turns playing!"
  for (let i = 0; i < 6 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
  expect(await talk(page)).toBeNull();
}

/**
 * Tempo mode: once the student's phrase is on the tug's clock, its keys are pressed at their times (`phrase`, or none to
 * miss them all); the tug after the fact on it. `standStill`: the game stands still from the character's last notes to 1.5 s
 * after the student's first is due, as on a slow machine.
 */
async function roundInTime(page: Page, notes: 'phrase' | 'none', standStill = false): Promise<TugView> {
  const before = (await tug(page))!.turn;
  await expect.poll(() => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { tugTransport: unknown }).tugTransport !== null, knoll)).toBe(true);
  if (notes === 'phrase') {
    await page.evaluate((k) => {
      const scene = window.__game.scene.getScene(k) as unknown as { tugTransport: { timeOfTick(t: number): number }; tugPhrase: { notes: { tick: number; midi: number }[] } };
      const clock = window.__game.registry.get('context').audio.clock as { toDomTime(songMs: number): number };
      const transport = scene.tugTransport;
      for (const note of scene.tugPhrase.notes) {
        const due = clock.toDomTime(transport.timeOfTick(note.tick)) - performance.now();
        // the key carries its own time stamp (as a real MIDI message does), sent a little early: a timer that fires late
        // on a busy machine does not make the note late
        const stamp = performance.now() + due;
        setTimeout(() => { window.__virtualDevice!.press(note.midi, 80, stamp); setTimeout(() => window.__virtualDevice!.release(note.midi), 400); }, Math.max(0, due - 40));
      }
    }, knoll);
  }
  if (standStill) {
    await page.evaluate((k) => new Promise<void>((done) => {
      const scene = window.__game.scene.getScene(k) as unknown as { tugTransport: { timeOfTick(t: number): number } };
      const { clock } = window.__game.registry.get('context').audio, at = scene.tugTransport.timeOfTick(0);
      const look = () => {
        if (clock.nowMs() < at - 1500) return void setTimeout(look, 10);
        while (clock.nowMs() < at + 1500);
        done();
      };
      look();
    }), knoll);
  }
  // the fact after the student's phrase
  await expect.poll(async () => { const v = await tug(page); return v !== null && v.turn > before && v.saying !== null; }, { timeout: 30_000 }).toBe(true);
  return (await tug(page))!;
}

/** Plays the student's next phrase (Puuvaim's before it ended at once, when his turn comes first); the standing after it. */
async function round(page: Page, play: Play): Promise<TugView> {
  // a new turn: the fact on the last phrase is gone
  await expect.poll(async () => { const v = await tug(page); return v !== null && v.who !== null && v.saying === null; }).toBe(true);
  if ((await tug(page))!.who === 'character') await endPhrase(page);
  await expect.poll(async () => (await tug(page))?.who).toBe('student');
  await playWithVirtualPiano(page, await studentKeys(page, knoll, play));
  await expect.poll(async () => (await tug(page))?.saying ?? null).not.toBeNull();
  return (await tug(page))!;
}

test.describe('the tug in the knoll (ft_1_21)', () => {
  test('ft_1_21.AC16 the tug opens from the conversation; ft_1_21.AC5 three won phrases win it; ft_1_21.AC15 the plain oak leaf, the first rung of its ladder (ft_1_21.AC18), is given and stands in the band', async ({ page }) => {
    const errors = await openTug(page);
    expect(await tug(page)).toMatchObject({ who: 'character', standing: 0 });
    expect(await loudnessesOf(page, knoll, 'tug')).toBeGreaterThan(1); // by his nature (ft_1_82.AC15)
    const first = await round(page, PHRASE);
    // ft_1_21.AC7 the fact after the phrase: the notes right first try
    expect(first).toMatchObject({ standing: 1, saying: '5/5' });
    expect((await round(page, PHRASE)).standing).toBe(2);
    await round(page, PHRASE);
    // won at +3: his closing line, then a press ends the tug in the scene
    await expect.poll(async () => (await tug(page))?.outcome).toBe('won');
    // the closing line counts the lines, never more than were played (AX-2.1)
    // and the XP it pays (AX-2.1)
    await expect.poll(async () => (await tug(page))?.saying).toBe('3 of 3 lines fell into place. Take this: Oak leaf. +30 XP');
    await page.keyboard.press('Space');
    await expect.poll(() => tug(page)).toBeNull();
    expect(await activeScenes(page)).toContain(knoll);
    await expect.poll(async () => (await world(page)).items).toEqual(['oak-leaf']);
    expect((await world(page)).met['puuvaim']!.tugs).toMatchObject({ won: 1, lost: 0 });
    // ft_1_21.AC15 the leaf is in the band's inventory at once, and again on the next visit
    expect(await inventory(page)).toEqual(['oak-leaf']);
    await page.evaluate((k) => { window.__game.scene.stop(k); window.__game.scene.start(k); }, knoll);
    await waitForScene(page, knoll);
    await expect.poll(() => inventory(page)).toEqual(['oak-leaf']);
    // ft_1_21.AC8 ft_1_21.AC9 the prize is kept as a tug record
    expect(await tugs(page)).toEqual([expect.objectContaining({ characterId: 'puuvaim', won: true, xp: 30 })]);
    expectNoErrors(errors);
  });

  test('ft_1_21.AC18 the prize ladder stands in the band as its best rung, in the first rung\'s place, every rung kept in the world', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const world = await profiles.worldOf(profiles.profile.id);
      await profiles.saveWorld(profiles.profile.id, { ...world, items: ['oak-leaf', 'acorn'] });
    });
    await page.evaluate((k) => { window.__game.scene.stop('menu'); window.__game.scene.start(k); }, knoll);
    await waitForScene(page, knoll);
    await expect.poll(() => inventory(page)).toEqual(['acorn']);
    expect((await world(page)).items).toEqual(['oak-leaf', 'acorn']);
    expectNoErrors(errors);
  });

  test('the corner Back is pressable over the tug and leaves it as Esc does, with nothing kept', async ({ page }) => {
    const errors = await openTug(page);
    await round(page, PHRASE);
    // the fact on it is gone: his next phrase plays
    await expect.poll(async () => (await tug(page))?.saying).toBeNull();
    await clickButton(page, knoll, await sceneButton(page, knoll, 'Map of Keri'));
    await expect.poll(() => tug(page)).toBeNull();
    expect(await activeScenes(page)).toContain(knoll);
    expect((await world(page)).met['puuvaim']!.tugs).toMatchObject({ won: 0, lost: 0 });
    expect(await tugs(page)).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_1_21.AC7 d312 a neighbour key and a wrong letter each show their mark after the phrase, the awaited and the played note named', async ({ page }) => {
    const errors = await openTug(page);
    expect((await round(page, 'neighbour')).saying).toMatch(/^0\/5 {2}\S+✓ \S+✗ ½[▲▼]$/);
    expect((await round(page, 'letter')).saying).toMatch(/^0\/6 {2}\S+✓ \S+✗ [▲▼]$/);
    await page.keyboard.press('Escape');
    await expect.poll(() => tug(page)).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_21.AC33 the phrases are read on the staff; ft_1_21.AC34 a wrong key waits on the same note; ft_1_21.AC35 each note shows as it is played', async ({ page }) => {
    const errors = await openTug(page);
    // the character's phrase and the student's next one are on the staff together while he plays
    await expect.poll(async () => (await tug(page))?.staff?.turns).toEqual([0, 1]);
    await endPhrase(page);
    await expect.poll(async () => (await tug(page))?.who).toBe('student');
    expect((await tug(page))!.staff).toMatchObject({ turns: [0, 1] });
    const keys = await studentKeys(page, knoll, PHRASE);
    // a wrong key: the turn stays the student's, nothing is said, and the cursor waits for the right key
    await playWithVirtualPiano(page, [61]);
    await expect.poll(async () => (await tug(page))?.live).toEqual({ right: 0, wrong: 1 });
    expect(await tug(page)).toMatchObject({ who: 'student', saying: null });
    // the notes after the first step count right first try as they are played, while the phrase goes on
    await playWithVirtualPiano(page, keys.slice(0, -1));
    await expect.poll(async () => (await tug(page))?.live.right ?? 0).toBeGreaterThan(0);
    expect(await tug(page)).toMatchObject({ who: 'student', saying: null, live: { wrong: 1 } });
    await playWithVirtualPiano(page, keys.slice(-1));
    // the wrong key cost its step's notes only: every note was still played and counted
    await expect.poll(async () => (await tug(page))?.saying ?? null).toMatch(new RegExp(`^[1-9]\\d*/${keys.length}`));
    expect((await tug(page))!.saying).not.toMatch(new RegExp(`^${keys.length}/`));
    // the phrase decided the step: the rag stands straight again
    expect((await tug(page))!.live).toEqual({ right: 0, wrong: 0 });
    expectNoErrors(errors);
  });

  test('d312 the student\'s turn with no note played for a while: their token pulses with no line, and playing goes on', async ({ page }) => {
    const errors = await openTug(page);
    await endPhrase(page);
    await expect.poll(async () => (await tug(page))?.who).toBe('student');
    // the scene's clock runs fast, so the twenty seconds pass in one
    await page.evaluate((k) => { (window.__game.scene.getScene(k) as unknown as { time: { timeScale: number } }).time.timeScale = 40; }, knoll);
    await expect.poll(async () => (await tug(page))?.nudging, { timeout: 10_000 }).toBe(true);
    expect((await tug(page))!.saying).toBeNull();
    await page.evaluate((k) => { (window.__game.scene.getScene(k) as unknown as { time: { timeScale: number } }).time.timeScale = 1; }, knoll);
    await playWithVirtualPiano(page, await studentKeys(page, knoll, PHRASE));
    await expect.poll(async () => (await tug(page))?.saying).toBe('5/5');
    expect((await tug(page))!.nudging).toBe(false);
    expectNoErrors(errors);
  });

  test('Esc leaves the tug in the scene, with nothing kept', async ({ page }) => {
    const errors = await openTug(page);
    await round(page, PHRASE);
    await page.keyboard.press('Escape');
    await expect.poll(() => tug(page)).toBeNull();
    await letGameRun(page, 3, 50);
    expect(await activeScenes(page)).toContain(knoll);
    expect((await world(page)).met['puuvaim']!.tugs).toMatchObject({ won: 0, lost: 0 });
    expect(await tugs(page)).toEqual([]);
    expectNoErrors(errors);
  });
  test('ft_1_21.AC19 the tug waits for practice: under three plays in the room Puuvaim says how many more, and nothing is played', async ({ page }) => {
    const errors = await openTug(page, 1);
    await expect.poll(async () => (await tug(page))?.saying).toBe('Practice my tune in your room first: 2 more plays.');
    expect((await tug(page))!.who).toBeNull();
    await page.keyboard.press('Space');
    await expect.poll(() => tug(page)).toBeNull();
    expect(await tugs(page)).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_1_21.AC6 a won level opens level 2 in Tempo mode: his phrase, then the student\'s on the beat after it, judged on time', async ({ page }) => {
    test.slow(); // three Wait rounds, then two rounds at the piece's tempo
    const errors = await openTug(page);
    for (let i = 0; i < 3; i++) await round(page, PHRASE);
    await expect.poll(async () => (await tug(page))?.closing).toBe(true);
    await page.keyboard.press('Space');
    await expect.poll(() => tug(page)).toBeNull();
    await expect.poll(async () => (await world(page)).met['puuvaim']?.tugs.won).toBe(1);
    // level 2 waits for practice of its own piece in Tempo mode (ft_1_21.AC19)
    await practise(page, 3, true, LEVEL_2, 'tempo');
    await pickTug(page);
    await expect.poll(async () => (await tug(page))?.who).toBe('character');
    expect(await tug(page)).toMatchObject({ level: 2, mode: 'tempo', standing: 0 });
    const won = await roundInTime(page, 'phrase');
    expect(won).toMatchObject({ standing: 1, saying: '♩5/5' });
    // Greensleeves has seven bars after its pick-up: his bars 5 and 6, then the short last phrase alone, the student's last bar
    // the game stands still while he ends and the student's one note goes by: the tug goes on all the same
    const missed = await roundInTime(page, 'none', true);
    expect(missed).toMatchObject({ standing: 0, saying: '♩0/1' });
    await page.keyboard.press('Escape');
    await expect.poll(() => tug(page)).toBeNull();
    expectNoErrors(errors);
  });
  test('ft_1_57.AC5 a power user\'s grade 5 wins level 1 in Wait mode, then plays level 2\'s phrase on the beat, every note on time', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&actors=1');
    await becomePowerUser(page);
    await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(5));
    await enterTug(page, 3);
    // Puuvaim's phrases cut short; every phrase of the student's is the auto-player's
    await expect.poll(async () => {
      const view = await tug(page);
      if (view?.who === 'character') await endPhrase(page);
      return view?.closing ?? false;
    }, { timeout: 60_000 }).toBe(true);
    await page.keyboard.press('Space');
    await expect.poll(() => tug(page)).toBeNull();
    await expect.poll(async () => (await world(page)).met['puuvaim']?.tugs.won).toBe(1);
    // level 2, Tempo mode: the phrase after his, on the tug's clock
    await practise(page, 3, true, LEVEL_2, 'tempo');
    await pickTug(page);
    await expect.poll(async () => (await tug(page))?.mode).toBe('tempo');
    // the phrase's score shows for a moment only: a slow machine's poll can miss it while the player plays on to the tug's end, so
    // the page looks every frame and stops the player at the first score
    const first = await page.waitForFunction((k) => {
      const view = (window.__game.scene.getScene(k) as unknown as { tugState: TugView | null }).tugState;
      if (!view?.saying?.startsWith('♩')) return null;
      window.__game.registry.get('context').autoPlay.setGrade(null);
      return { saying: view.saying, standing: view.standing };
    }, knoll, { polling: 'raf', timeout: 30_000 });
    expect(await first.jsonValue()).toEqual({ saying: '♩5/5', standing: 1 });
    await page.keyboard.press('Escape');
    await expect.poll(() => tug(page)).toBeNull();
    expectNoErrors(errors);
  });

  test('a closing line too long for one page shows every page: a press turns to the next, the last press ends the tug', async ({ page }) => {
    const errors = await openTug(page);
    for (let i = 0; i < 3; i++) await round(page, PHRASE);
    await expect.poll(async () => (await tug(page))?.closing).toBe(true);
    await page.keyboard.press('Space');
    await expect.poll(() => tug(page)).toBeNull();
    // level 2 waits for better plays of its piece: the gate's line ends with what to do, on its second page
    await practise(page, 3, false, LEVEL_2, 'tempo');
    await pickTug(page);
    await expect.poll(async () => (await tug(page))?.saying ?? '').toContain('Practice it more in your room.');
    expect(await tug(page)).toMatchObject({ closing: true, page: 0 });
    await page.keyboard.press('Space');
    await expect.poll(async () => (await tug(page))?.page).toBe(1);
    await page.keyboard.press('Space');
    await expect.poll(() => tug(page)).toBeNull();
    expectNoErrors(errors);
  });

  test('after a won level 1, "Teach me" teaches the piece level 2 asks to learn, not the one already won', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1&learn=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const world = await profiles.worldOf(profiles.profile.id);
      await profiles.saveWorld(profiles.profile.id, {
        ...world,
        flags: ['met-puuvaim', 'puuvaim-taught-said', 'known-puuvaim'],
        met: { puuvaim: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: ['both-hands'], tugs: { won: 1, lost: 0, bestLevel: 1 } } },
      });
    });
    await page.evaluate((k) => { window.__game.scene.stop('menu'); window.__game.scene.start(k); }, knoll);
    await waitForScene(page, knoll);
    await letGameRun(page, 3, 50);
    expect(await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkTo(id: string): Promise<boolean> }).talkTo('puuvaim'), knoll)).toBe(true);
    for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
    // the band asks first (ft_1_83): "Let's talk about something else." leads on to the lesson
    if ((await talk(page))?.node.startsWith('band-')) {
      await page.keyboard.press('2');
      await expect.poll(async () => { const now = await talk(page); if (now?.showing !== 'choices') await page.keyboard.press('Space'); return now; }).toMatchObject({ node: 'menu', showing: 'choices' });
    }
    await page.keyboard.press('1'); // "Teach me a tune!"
    await page.keyboard.press('Space');
    // the story told is of the tune he teaches (ft_1_22.AC19)
    expect(await talk(page)).toMatchObject({ line: `piece.${LEVEL_2.piece}.about` });
    for (let i = 0; i < 6 && (await talk(page)) !== null && (await activeScenes(page)).includes(knoll); i++) await page.keyboard.press('Space');
    await waitForScene(page, 'practice');
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { fullChart: { id: string } }).fullChart.id)).toBe(LEVEL_2.piece);
    expectNoErrors(errors);
  });
});

/** The tug Kiur practises in the room (ft_1_21.AC14), for the tests. */
const roomTug = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { tugState: TugView | null }).tugState);

/** The room, after three clean plays of Puuvaim's first piece; no character met. */
async function toRoomWithKiur(page: Page): Promise<PageErrors> {
  const errors = await openGame(page, '?device=virtual');
  await practise(page, 3);
  await page.evaluate(() => {
    window.__game.scene.stop('menu');
    window.__game.scene.start('profile');
  });
  await waitForScene(page, 'profile');
  await letGameRun(page, 3, 50);
  return errors;
}

/** Kiur pressed on the bed, then Tug: the piece book opens; the piece picked there comes back to the room, where his tug opens. */
async function pressKiur(page: Page, title = 'Both Hands'): Promise<void> {
  await expect.poll(() => sceneButton(page, 'profile', 'Kiur')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Kiur'));
  await expect.poll(() => sceneButton(page, 'profile', 'Tug')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Tug'));
  await waitForScene(page, 'menu');
  await clickButton(page, 'menu', await showMenuPageWith(page, title));
  await waitForScene(page, 'profile');
  await expect.poll(() => roomTug(page)).not.toBeNull();
}

/** A round of the practice tug in the room: Kiur's phrase cut short, then the student's `notes`; the tug after the fact. */
async function roomRound(page: Page, play: Play): Promise<TugView> {
  await expect.poll(async () => { const v = await roomTug(page); return v !== null && v.who !== null && v.saying === null; }).toBe(true);
  if ((await roomTug(page))!.who === 'character') await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { endTugPhrase(): void }).endTugPhrase());
  await expect.poll(async () => (await roomTug(page))?.who).toBe('student');
  await playWithVirtualPiano(page, await studentKeys(page, 'profile', play));
  await expect.poll(async () => (await roomTug(page))?.saying ?? null).not.toBeNull();
  return (await roomTug(page))!;
}

test.describe('Kiur the trainer in the room (ft_1_21.AC14)', () => {
  test('ft_1_42.AC3 the room falls silent while Kiur\'s tug is on: no sound effect plays over it', async ({ page }) => {
    const errors = await toRoomWithKiur(page);
    await pressKiur(page);
    const effectPlays = () => page.evaluate(() => (window.__game.registry.get('context') as { soundEffects: { play(id: string): boolean } }).soundEffects.play('carrierArrives'));
    expect(await effectPlays()).toBe(false);
    expectNoErrors(errors);
  });

  test('ft_1_21.AC14 Kiur tugs any piece picked from the piece book: won and lost at 2, nothing kept, no cool-down', async ({ page }) => {
    const errors = await toRoomWithKiur(page);
    // the pointer on Kiur wakes him: his awake look shows (alpha 1), clear while he sleeps
    const kiurAwake = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { root: { list: { name: string; alpha: number }[] } }).root.list.find((o) => o.name === 'awake:kiur')?.alpha);
    await expect.poll(() => sceneButton(page, 'profile', 'Kiur')).toBeGreaterThanOrEqual(0);
    expect(await kiurAwake()).toBe(0);
    const at = await buttonPoint(page, 'profile', await sceneButton(page, 'profile', 'Kiur'));
    await page.mouse.move(at.x, at.y);
    await expect.poll(kiurAwake).toBe(1);
    await page.mouse.move(2, 2);
    await expect.poll(kiurAwake).toBe(0);
    // no character met: he trains all the same
    await pressKiur(page);
    expect(await roomTug(page)).toMatchObject({ who: 'character', standing: 0, level: 1 });
    expect(await roomRound(page, WRONG)).toMatchObject({ standing: -1 });
    expect((await roomTug(page))!.saying).toMatch(/^0\/5 {2}\S+✓ \S+✗ [▲▼]$/);
    await roomRound(page, WRONG);
    await expect.poll(async () => (await roomTug(page))?.outcome).toBe('lost');
    // the closing line: the counted fact only (d312)
    await expect.poll(async () => (await roomTug(page))?.saying).toBe('0 of 2 lines fell into place.');
    await page.keyboard.press('Space');
    await expect.poll(() => roomTug(page)).toBeNull();
    // nothing kept: no character record and no tug record
    expect((await world(page)).met).toEqual({});
    expect(await tugs(page)).toEqual([]);
    // no cool-down: he tugs again at once; Esc leaves it, and the room stays
    await pressKiur(page);
    await expect.poll(async () => (await roomTug(page))?.who).toBe('character');
    await page.keyboard.press('Escape');
    await expect.poll(() => roomTug(page)).toBeNull();
    expect(await activeScenes(page)).toContain('profile');
    expectNoErrors(errors);
  });
});

/** The turn strip's cells now on screen, left to right: `<who>-<state>`, as the tug names them. */
const turnCells = (page: Page) => page.evaluate((k) => {
  const found: { name: string; x: number }[] = [];
  type Node = { name: string; x: number; list?: Node[] };
  const walk = (list: Node[]) => list.forEach((o) => {
    if (o.name.startsWith('tugTurn-')) found.push({ name: o.name.split('-').slice(1, 3).join('-'), x: o.x });
    if (o.list) walk(o.list);
  });
  walk((window.__game.scene.getScene(k) as unknown as { children: { list: Node[] } }).children.list);
  return found.sort((a, b) => a.x - b.x).map((c) => c.name);
}, knoll);

test('ft_1_21.AC7 the turn strip shows whose phrase is whose: the character\'s blocks in one lane and the student\'s in another, the turn now lit, the played ones dimmed', async ({ page }) => {
  await openTug(page);
  // Both Hands at level 1: two phrases, the character's first
  await expect.poll(() => turnCells(page)).toEqual(['character-now', 'student-coming']);
  await endPhrase(page);
  await expect.poll(async () => (await tug(page))?.who).toBe('student');
  expect(await turnCells(page)).toEqual(['character-played', 'student-now']);
  await playWithVirtualPiano(page, await studentKeys(page, knoll, PHRASE));
  await expect.poll(async () => (await tug(page))?.saying ?? null).not.toBeNull();
  // the pass is over undecided: the roles swap and the strip shows the new pass, the student's phrase first
  await expect.poll(async () => { const v = await tug(page); return v !== null && v.who !== null && v.saying === null; }).toBe(true);
  expect(await turnCells(page)).toEqual(['student-now', 'character-coming']);
});
