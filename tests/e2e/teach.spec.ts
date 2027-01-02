// Covers ft_1_22.AC3 (Puuvaim teaches his phrase in the knoll: on the staff, three tries, heard or not yet; with learning off)
// and ft_1_32.AC15 (with learning on, his teaching is learning bar by bar, and back to the knoll).
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, clickButton, expectNoErrors, letGameRun, loudnessesOf, openGame, playWithVirtualPiano, sceneButton, waitForScene, type PageErrors } from './helpers';

interface TalkState { showing: 'line' | 'student' | 'choices'; node: string; line: string }
interface Teach { who: 'character' | 'student' | null; piece: string; level: number; tries: boolean[]; outcome?: 'heard' | 'notYet'; saying: string | null; closing: boolean; staff: boolean; notFirst: number[]; nudging: boolean }

const knoll = 'knoll';
const teach = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { teachState: Teach | null }).teachState, knoll);
const talk = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkState: TalkState | null }).talkState, knoll);
const endPhrase = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { endPhrase(): void }).endPhrase(), knoll);
const taughtOn = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  const world = (await profiles.worldOf(profiles.profile.id)) as { met: Record<string, { taughtOn?: Record<string, string> }> };
  return world.met['puuvaim']?.taughtOn ?? null;
});

const taught = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  const world = (await profiles.worldOf(profiles.profile.id)) as { met: Record<string, { taught: string[] }> };
  return world.met['puuvaim']?.taught ?? null;
});

/** The oak spirit's first piece, `both-hands`, its keys in order (a chord as the right hand's key, then the left's). */
const TUNE = [60, 48, 64, 67, 52, 55, 65, 55, 62, 60, 48, 64, 48, 67, 55, 67, 52, 64, 48, 65, 55, 64, 62, 60, 60, 48];
/** Thirteen notes right first try of twenty-six (under level 1's 60 per cent): the first thirteen each after a wrong key. */
const MISSED = [...TUNE.slice(0, 13).flatMap((n) => [61, n]), ...TUNE.slice(13)];

/** The knoll with Puuvaim standing (`?actors=1`), his talk opened and "Teach me a tune!" picked. */
async function openTeach(page: Page, learn = false): Promise<PageErrors> {
  const errors = await openGame(page, `?device=virtual&actors=1${learn ? '&learn=1' : ''}`);
  await page.evaluate((k) => {
    window.__game.scene.stop('menu');
    window.__game.scene.start(k);
  }, knoll);
  await waitForScene(page, knoll);
  await letGameRun(page, 3, 50);
  expect(await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkTo(id: string): Promise<boolean> }).talkTo('puuvaim'), knoll)).toBe(true);
  for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
  await page.keyboard.press('1'); // what he knows and teaches comes first (ft_1_22.AC10)
  for (let i = 0; i < 6 && (await talk(page))?.node !== 'who'; i++) await page.keyboard.press('Space');
  for (let i = 0; i < 6 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
  await page.keyboard.press('1'); // "Teach me a tune!"
  for (let i = 0; i < 6 && (await activeScenes(page)).includes(knoll) && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
  if (!learn) expect(await talk(page)).toBeNull();
  return errors;
}

/** One try: his playing cut short, then the student's notes; the view after the fact on it. */
async function tryIt(page: Page, notes: number[]): Promise<Teach> {
  await expect.poll(async () => (await teach(page))?.who).toBe('character');
  await endPhrase(page);
  await expect.poll(async () => (await teach(page))?.who).toBe('student');
  await playWithVirtualPiano(page, notes);
  await expect.poll(async () => (await teach(page))?.saying ?? null).not.toBeNull();
  return (await teach(page))!;
}

test.describe('Puuvaim teaches his phrase in the knoll (ft_1_22.AC3)', () => {
  test('ft_1_22.AC3 he plays it with the staff shown, by his nature (ft_1_82.AC15); a missed try, then one that passes: the phrase is heard and kept with him', async ({ page }) => {
    const errors = await openTeach(page);
    expect(await teach(page)).toMatchObject({ who: 'character', piece: 'both-hands', level: 1, tries: [], staff: true });
    expect(await loudnessesOf(page, knoll, 'teach')).toBeGreaterThan(1);
    // the fact is the count (d312): the staff shows the wrong keys
    const missed = await tryIt(page, MISSED);
    expect(missed).toMatchObject({ tries: [false], saying: '✓13/26' });
    // the staff marks the thirteen notes found only after a wrong key, not every note as right
    expect(missed.notFirst).toHaveLength(13);
    expect(await tryIt(page, TUNE)).toMatchObject({ tries: [false, true], outcome: 'heard', saying: '✓26/26' });
    await expect.poll(async () => (await teach(page))?.saying).toContain('You played my tune');
    expect((await teach(page))!.staff).toBe(false);
    await page.keyboard.press('Space');
    await expect.poll(() => teach(page)).toBeNull();
    await expect.poll(() => taught(page)).toEqual(['both-hands']);
    // the day it was taught is kept: heard becomes mine on a later day (ft_1_22.AC5)
    expect(Object.keys((await taughtOn(page)) ?? {})).toEqual(['both-hands']);
    expect(await activeScenes(page)).toContain(knoll);
    expectNoErrors(errors);
  });

  test('ft_1_22.AC3 three missed tries: not yet, nothing kept and nothing lost', async ({ page }) => {
    const errors = await openTeach(page);
    for (let i = 0; i < 3; i++) await tryIt(page, MISSED);
    await expect.poll(async () => (await teach(page))?.outcome).toBe('notYet');
    await expect.poll(async () => (await teach(page))?.saying).toBe('Not yet: 13 of 26 notes right. Practice it in your room, then come back.');
    await page.keyboard.press('Space');
    await expect.poll(() => teach(page)).toBeNull();
    expect(await taught(page)).toEqual([]);
    expectNoErrors(errors);
  });

  test('the corner Back is pressable over the teaching and leaves it as Esc does, with nothing kept', async ({ page }) => {
    const errors = await openTeach(page);
    await expect.poll(async () => (await teach(page))?.who).toBe('character');
    await endPhrase(page);
    await expect.poll(async () => (await teach(page))?.who).toBe('student');
    await clickButton(page, knoll, await sceneButton(page, knoll, 'Map of Keri'));
    await expect.poll(() => teach(page)).toBeNull();
    expect(await activeScenes(page)).toContain(knoll);
    expect(await taught(page)).toEqual([]);
    expectNoErrors(errors);
  });

  test('d312 a try with no note played for a while: the note over the student hops with no line, and the first note stops it', async ({ page }) => {
    const errors = await openTeach(page);
    await expect.poll(async () => (await teach(page))?.who).toBe('character');
    await endPhrase(page);
    await expect.poll(async () => (await teach(page))?.who).toBe('student');
    expect((await teach(page))!.saying).toBeNull();
    // the scene's clock runs fast, so the twenty seconds pass in one
    await page.evaluate((k) => { (window.__game.scene.getScene(k) as unknown as { time: { timeScale: number } }).time.timeScale = 40; }, knoll);
    await expect.poll(async () => (await teach(page))?.nudging, { timeout: 10_000 }).toBe(true);
    expect((await teach(page))!.saying).toBeNull();
    await playWithVirtualPiano(page, [TUNE[0]!]);
    await expect.poll(async () => (await teach(page))?.nudging).toBe(false);
    expectNoErrors(errors);
  });

  test('Esc leaves the teaching in the scene, with nothing kept', async ({ page }) => {
    const errors = await openTeach(page);
    await expect.poll(async () => (await teach(page))?.who).toBe('character');
    await page.keyboard.press('Escape');
    await expect.poll(() => teach(page)).toBeNull();
    expect(await activeScenes(page)).toContain(knoll);
    expect(await taught(page)).toEqual([]);
    expectNoErrors(errors);
  });
});

test.describe('Puuvaim teaches his phrase bar by bar (ft_1_32.AC15)', () => {
  const learning = (page: Page) => page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as { learn: { run: { firstBar: number } } | null; chart: { id: string } };
    return { piece: scene.chart.id, first: scene.learn?.run.firstBar ?? null };
  });

  test('ft_1_32.AC15 "Teach me" opens his piece in learning bar by bar, and Back returns to the knoll', async ({ page }) => {
    const errors = await openTeach(page, true);
    await waitForScene(page, 'practice');
    expect(await learning(page)).toEqual({ piece: 'both-hands#bars-1-1', first: 0 });
    await page.keyboard.press('Escape');
    await waitForScene(page, knoll);
    expect(await activeScenes(page)).not.toContain('practice');
    expect(await taught(page)).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_1_32.AC15 his piece once learned is kept as taught when the knoll opens again', async ({ page }) => {
    const errors = await openTeach(page, true);
    await waitForScene(page, 'practice');
    await page.evaluate(() => window.__game.registry.get('context').profiles.saveLearnProgress('both-hands', {
      step: 999, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-21', stepBars: 1, handsApart: true,
    }));
    await page.keyboard.press('Escape');
    await waitForScene(page, knoll);
    await expect.poll(() => taught(page)).toEqual(['both-hands']);
    expectNoErrors(errors);
  });

  test('ft_1_22.AC19 his first piece known, he teaches the next and tells its story; a piece the teacher picked for him is taught instead', async ({ page }) => {
    const errors = await openTeach(page, true);
    await waitForScene(page, 'practice');
    await page.evaluate(() => window.__game.registry.get('context').profiles.saveLearnProgress('both-hands', {
      step: 999, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-21', stepBars: 1, handsApart: true,
    }));
    await page.keyboard.press('Escape');
    await waitForScene(page, knoll);
    await expect.poll(() => taught(page)).toEqual(['both-hands']);

    /** Asks for a tune: the line he says of it, and the piece learning opens on. */
    const askTune = async () => {
      await letGameRun(page, 3, 50);
      expect(await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkTo(id: string): Promise<boolean> }).talkTo('puuvaim'), knoll)).toBe(true);
      const pick = async () => {
        for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
        const { node } = (await talk(page))!;
        // "Teach me a tune!", or "Something else." while he wants something himself (ft_1_73), as on some days
        await page.keyboard.press(node === 'menu' ? '1' : '2');
        await page.keyboard.press('Space');
        return node;
      };
      // what he opens with differs by day: anything but his menu leads there by its second choice
      for (let i = 0; i < 3 && (await pick()) !== 'menu'; i++);
      await expect.poll(async () => (await talk(page))?.node).toBe('teach');
      const { line } = (await talk(page))!;
      for (let i = 0; i < 20 && (await activeScenes(page)).includes(knoll) && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
      await waitForScene(page, 'practice');
      const piece = await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { fullChart: { id: string } }).fullChart.id);
      await page.keyboard.press('Escape');
      await waitForScene(page, knoll);
      return { line, piece };
    };
    // the first talk after the teaching only sends the student to practise
    await letGameRun(page, 3, 50);
    await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkTo(id: string): Promise<boolean> }).talkTo('puuvaim'), knoll);
    for (let i = 0; i < 6 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
    expect(await askTune()).toEqual({ line: 'piece.runo-song.about', piece: 'runo-song' });

    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      await profiles.saveCurriculum(profiles.profile.id, { base: 85, pieces: [], calendar: [], cast: { characters: { puuvaim: { piece: 'little-steps' } } } });
    });
    await page.evaluate((k) => { (window.__game.scene.getScene(k) as unknown as { scene: { restart(): void } }).scene.restart(); }, knoll);
    await waitForScene(page, knoll);
    expect(await askTune()).toEqual({ line: 'talk.tuneChosen', piece: 'little-steps' });
    expectNoErrors(errors);
  });

  test('ft_1_22.AC23 the lamp technician, whose lullaby the student knows, teaches another tune and tells its story', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1&learn=1&now=1998-11-20T12:00:00&wind=1');
    await page.evaluate(async (k) => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
      const met = { firstDay: '1998-11-18', lastDay: '1998-11-19', taught: ['technician-1'], taughtOn: { 'technician-1': '1998-11-19' }, tugs: { won: 0, lost: 0, bestLevel: 0 } };
      await profiles.saveWorld(id, { ...(await profiles.worldOf(id))!, flags: ['met-technician', 'known-technician', 'technician-taught-said'], met: { technician: met } });
      window.__game.scene.stop('menu');
      window.__game.scene.start(k);
    }, knoll);
    await waitForScene(page, knoll);
    await letGameRun(page, 3, 50);
    expect(await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkTo(id: string): Promise<boolean> }).talkTo('technician'), knoll)).toBe(true);
    // the band's wish comes first; "Let's talk about something else." leads on to the lesson
    for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
    expect(await talk(page)).toMatchObject({ node: 'band-soft' });
    await page.keyboard.press('2');
    await expect.poll(async () => { const now = await talk(page); if (now?.showing !== 'choices') await page.keyboard.press('Space'); return now; }).toMatchObject({ node: 'menu', showing: 'choices' });
    await page.keyboard.press('1'); // "Teach me a song!"
    await expect.poll(async () => { if ((await talk(page))?.showing === 'student') await page.keyboard.press('Space'); return talk(page); }).toMatchObject({ node: 'teach', line: 'piece.technician-2.about' });
    for (let i = 0; i < 12 && (await activeScenes(page)).includes(knoll) && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
    await waitForScene(page, 'practice');
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { fullChart: { id: string } }).fullChart.id)).toBe('technician-2');
    expectNoErrors(errors);
  });
});
